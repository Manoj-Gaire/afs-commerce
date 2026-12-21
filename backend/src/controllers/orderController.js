import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import Order, { ORDER_STATUSES, PAYMENT_STATUSES } from '../models/Order.js';
import Product, { PRODUCT_CATEGORIES } from '../models/Product.js';
import User from '../models/User.js';
import Cart from '../models/Cart.js';
import { getImageUrl } from '../utils/productImages.js';
// Single source of truth for delivery pricing (used by checkout and orders).
import {
  FREE_SHIPPING_THRESHOLD_NPR,
  computeDeliveryCharge,
} from '../config/shipping.js';
import {
  ORDER_STATUS_TRANSITIONS,
  roundMoney,
  statusLabel,
  validateCustomerAndShipping,
} from '../utils/orderValidation.js';

export { FREE_SHIPPING_THRESHOLD_NPR, ORDER_STATUS_TRANSITIONS };

const badRequest = (res, message, errors) =>
  res.status(400).json({ success: false, message, ...(errors ? { errors } : {}) });

const cartLineKey = (productId, size = '', color = '') =>
  `${String(productId)}|${String(size ?? '')}|${String(color ?? '')}`;

const generateOrderNumber = () => {
  const now = new Date();
  const date = [
    now.getUTCFullYear(),
    String(now.getUTCMonth() + 1).padStart(2, '0'),
    String(now.getUTCDate()).padStart(2, '0'),
  ].join('');
  return `AFS-${date}-${randomBytes(4).toString('hex').toUpperCase()}`;
};

const DEFAULT_STATUS_NOTES = {
  pending: 'Order placed successfully.',
  confirmed: 'Order confirmed by admin.',
  processing: 'Order is being prepared.',
  shipped: 'Order has been dispatched.',
  out_for_delivery: 'Order is out for delivery.',
  delivered: 'Order delivered to customer.',
  cancelled: 'Order cancelled by admin.',
};

/**
 * MongoDB transactions work on replica sets / sharded clusters (including
 * Atlas). Standalone servers do not support them, so callers fall back to
 * conditional atomic updates plus compensation there.
 */
const canUseTransaction = () => {
  const type = mongoose.connection?.client?.topology?.description?.type;
  return Boolean(type && type !== 'Single');
};

/**
 * Build the audit trail for an order. Legacy orders created before
 * statusHistory existed get a sensible synthetic history so both customer and
 * admin timelines still render.
 */
const buildStatusHistory = (order) => {
  const raw = Array.isArray(order?.statusHistory) ? order.statusHistory : [];
  const history = raw.map((entry) => ({
    status: entry.status,
    updatedAt: entry.updatedAt ?? entry.date ?? order?.createdAt ?? null,
    updatedBy: entry.updatedBy ?? 'system',
    updatedByUser: entry.updatedByUser ?? null,
    note: entry.note ?? '',
  }));

  if (history.length === 0) {
    if (order?.createdAt) {
      history.push({
        status: 'pending',
        updatedAt: order.createdAt,
        updatedBy: 'system',
        updatedByUser: null,
        note: 'Order placed.',
      });
    }
    if (order?.status && order.status !== 'pending') {
      history.push({
        status: order.status,
        updatedAt: order.updatedAt ?? order.createdAt ?? null,
        updatedBy: 'system',
        updatedByUser: null,
        note: '',
      });
    }
    return history;
  }

  // If the status was changed directly in MongoDB (bypassing the API), the
  // stored history has no entry for the new status. Synthesize one so the
  // customer's tracking timeline reflects the change automatically.
  const currentStatus = order?.status;
  if (currentStatus && history[history.length - 1]?.status !== currentStatus) {
    const lastStamp = history[history.length - 1]?.updatedAt;
    const updatedAt = order?.updatedAt ?? order?.createdAt ?? new Date();
    const lastTime = lastStamp ? new Date(lastStamp).getTime() : 0;
    const stamp =
      lastTime > new Date(updatedAt).getTime() ? lastStamp : updatedAt;
    history.push({
      status: currentStatus,
      updatedAt: stamp,
      updatedBy: 'system',
      updatedByUser: null,
      note: `Status updated to ${statusLabel(currentStatus)}.`,
    });
  }
  return history;
};

/**
 * Normalise an order document (Mongoose doc or lean object) for API output.
 * Adds spec-friendly aliases (`orderId`, `orderStatus`, `shippingCost`,
 * `totalAmount`) and fills defaults for orders saved before those fields
 * existed. Existing frontend fields (`orderNumber`, `status`, `shippingFee`,
 * `total`) remain untouched for backwards compatibility.
 */
const presentOrder = (doc) => {
  if (!doc) return doc;
  const plain =
    typeof doc.toObject === 'function'
      ? doc.toObject({ virtuals: false })
      : { ...doc };

  const sourceCustomer =
    plain.customerDetails && typeof plain.customerDetails === 'object'
      ? plain.customerDetails
      : {};
  const hasCustomerDetails = ['name', 'email', 'phone', 'altPhone'].some(
    (key) => Boolean(sourceCustomer[key]),
  );
  const customerDetails = hasCustomerDetails
    ? {
        name: sourceCustomer.name ?? '',
        email: sourceCustomer.email ?? '',
        phone: sourceCustomer.phone ?? '',
        altPhone: sourceCustomer.altPhone ?? '',
      }
    : {
        name: plain.shippingAddress?.name ?? '',
        email: plain.shippingAddress?.email ?? '',
        phone: plain.shippingAddress?.phone ?? '',
        altPhone: plain.shippingAddress?.altPhone ?? '',
      };

  // Keep payment status consistent with the effective status even when the
  // status was edited directly in MongoDB without touching paymentStatus.
  const rawPaymentStatus = plain.paymentStatus ?? 'pending';
  let paymentStatus = rawPaymentStatus;
  if (plain.status === 'delivered' && rawPaymentStatus !== 'paid') {
    paymentStatus = 'paid';
  } else if (plain.status === 'cancelled' && rawPaymentStatus === 'paid') {
    paymentStatus = 'refunded';
  }

  return {
    ...plain,
    orderId: plain.orderNumber ?? '',
    orderStatus: plain.status,
    shippingCost: plain.shippingFee ?? 0,
    totalAmount: plain.total ?? 0,
    discount: plain.discount ?? 0,
    paymentStatus,
    customerDetails,
    shippingAddress: {
      altPhone: '',
      landmark: '',
      country: 'Nepal',
      instructions: '',
      ...(plain.shippingAddress ?? {}),
    },
    statusHistory: buildStatusHistory(plain),
  };
};

/**
 * Build order lines from the server-side cart. Product prices, availability
 * and variants are always read from MongoDB; nothing is trusted from the
 * client. A client-supplied list is only used when the cart is empty (legacy
 * clients), and is validated exactly the same way.
 */
const buildOrderLines = async (userId, fallbackItems) => {
  const cart = await Cart.findOne({ user: userId }).populate('items.product');
  const source = cart && cart.items.length > 0
    ? cart.items.map((item) => ({
        productId: item.product?._id ?? item.product,
        quantity: item.quantity,
        selectedSize: item.selectedSize,
        selectedColor: item.selectedColor,
      }))
    : Array.isArray(fallbackItems)
      ? fallbackItems
      : [];

  if (source.length === 0) {
    return { error: 'Your cart is empty. Add at least one item to place an order.' };
  }
  if (source.length > 100) {
    return { error: 'An order can contain at most 100 distinct products.' };
  }

  const merged = new Map();
  const totalsByProduct = new Map();
  for (const raw of source) {
    const productId = raw?.productId ?? raw?.id ?? raw?.product;
    const quantity = Number(raw?.quantity ?? 1);
    const selectedSize = String(raw?.selectedSize ?? '');
    const selectedColor = String(raw?.selectedColor ?? '');
    if (!productId || !mongoose.isValidObjectId(String(productId))) {
      return { error: 'One of the cart items has an invalid product ID.' };
    }
    if (!Number.isInteger(quantity) || quantity < 1) {
      return { error: 'Quantities must be whole numbers of at least 1.' };
    }
    const key = cartLineKey(productId, selectedSize, selectedColor);
    const previous = merged.get(key);
    merged.set(key, {
      productId: String(productId),
      quantity: (previous?.quantity ?? 0) + quantity,
      selectedSize,
      selectedColor,
    });
    totalsByProduct.set(
      String(productId),
      (totalsByProduct.get(String(productId)) ?? 0) + quantity,
    );
  }

  const products = await Product.find({ _id: { $in: [...totalsByProduct.keys()] } });
  const byId = new Map(products.map((product) => [product._id.toString(), product]));

  const orderItems = [];
  for (const line of merged.values()) {
    const product = byId.get(line.productId);
    if (!product || !PRODUCT_CATEGORIES.includes(product.category) || product.isActive === false) {
      return { error: `"${product?.name ?? 'One of the products'}" is no longer available.` };
    }
    if (
      Array.isArray(product.sizes) &&
      product.sizes.length > 0 &&
      line.selectedSize &&
      !product.sizes.includes(line.selectedSize)
    ) {
      return { error: `"${line.selectedSize}" is not an available size for "${product.name}".` };
    }
    if (
      Array.isArray(product.colors) &&
      product.colors.length > 0 &&
      line.selectedColor &&
      !product.colors.includes(line.selectedColor)
    ) {
      return { error: `"${line.selectedColor}" is not an available colour for "${product.name}".` };
    }
    const available = Number(product.stock) || 0;
    const requested = totalsByProduct.get(line.productId);
    if (available < requested) {
      return {
        error: `Insufficient stock for "${product.name}". Only ${available} available.`,
      };
    }
    orderItems.push({
      product: product._id,
      name: product.name,
      price: product.price,
      quantity: line.quantity,
      selectedSize: line.selectedSize,
      selectedColor: line.selectedColor,
      image: getImageUrl(product.images?.[0]),
    });
  }

  const subtotal = roundMoney(
    orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0),
  );
  const shippingFee = computeDeliveryCharge(subtotal);
  return { orderItems, subtotal, shippingFee, total: roundMoney(subtotal + shippingFee) };
};

/**
 * Atomically reserve stock for each order line. Each decrement is conditional
 * on the product still having enough stock (and still being active), so two
 * concurrent orders can never oversell. If any line fails, every previously
 * reserved line is returned before the caller responds.
 */
const reserveStock = async (orderItems, session) => {
  const reserved = [];
  try {
    for (const item of orderItems) {
      const result = await Product.updateOne(
        {
          _id: item.product,
          isActive: { $ne: false },
          stock: { $gte: item.quantity },
        },
        { $inc: { stock: -item.quantity, soldCount: item.quantity } },
        session ? { session } : undefined,
      );
      if (result.modifiedCount !== 1) {
        // Inside a transaction the whole reservation is rolled back by abort;
        // without one we compensate explicitly.
        if (!session) await releaseStock(reserved);
        const latest = await Product.findById(item.product).lean();
        const message =
          latest && latest.stock < item.quantity
            ? `Insufficient stock for "${item.name}". Only ${Math.max(0, latest.stock ?? 0)} available.`
            : `"${item.name}" is no longer available.`;
        return { error: message };
      }
      reserved.push(item);
    }
    return { reserved };
  } catch (error) {
    if (!session) await releaseStock(reserved);
    throw error;
  }
};

/**
 * Return quantities to stock (compensating rollback or cancellation). Uses a
 * pipeline update so `soldCount` never drops below zero for legacy orders
 * that were saved before soldCount was tracked.
 */
const restoreStock = async (items) => {
  if (!items || items.length === 0) return;
  await Promise.all(
    items.map((item) =>
      Product.updateOne(
        { _id: item.product },
        [
          {
            $set: {
              stock: { $add: [{ $ifNull: ['$stock', 0] }, item.quantity] },
              soldCount: {
                $max: [
                  0,
                  { $subtract: [{ $ifNull: ['$soldCount', 0] }, item.quantity] },
                ],
              },
            },
          },
        ],
        { updatePipeline: true },
      ),
    ),
  );
};

/** Compensating action that returns reserved quantities to stock. */
const releaseStock = restoreStock;

const sendOrder = (res, status, message, order, extra = {}) =>
  res.status(status).json({ success: true, message, order: presentOrder(order), ...extra });

/**
 * Look up an order already saved for an idempotency key. Polls briefly because
 * a concurrent duplicate submit may hit a transaction write conflict while the
 * winning request is still committing.
 */
const findExistingOrder = async (requestId, userId, attempts = 10) => {
  if (!requestId) return null;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const existing = await Order.findOne({ requestId, user: userId });
    if (existing) return existing;
    if (attempt < attempts - 1) {
      await new Promise((resolve) => setTimeout(resolve, 75));
    }
  }
  return null;
};

// POST /api/orders
export const createOrder = async (req, res, next) => {
  let session = null;
  let reservation = null;
  let requestId = '';
  try {
    const { shippingAddress, paymentMethod } = req.body ?? {};

    // --- 1. Validate customer + delivery information ----------------------
    const {
      errors,
      shippingAddress: cleanAddress,
      customerDetails,
    } = validateCustomerAndShipping(shippingAddress);
    if (paymentMethod !== undefined && paymentMethod !== 'cod') {
      errors.push({
        field: 'paymentMethod',
        message: 'Only cash on delivery is currently supported.',
      });
    }
    if (errors.length > 0) return badRequest(res, errors[0].message, errors);

    // --- 2. Idempotency: a retried/double submit returns the existing order -
    const rawRequestId = req.body?.requestId ?? req.get('Idempotency-Key') ?? '';
    const clientRequestId = typeof rawRequestId === 'string' ? rawRequestId.trim() : '';
    if (clientRequestId.length > 100) {
      return badRequest(res, 'Invalid order request identifier.', [
        { field: 'requestId', message: 'Invalid order request identifier.' },
      ]);
    }
    requestId = clientRequestId ? `${req.user._id}:${clientRequestId}` : '';
    if (requestId) {
      const existing = await Order.findOne({ requestId, user: req.user._id });
      if (existing) {
        return sendOrder(res, 200, 'Order placed successfully.', existing, { duplicate: true });
      }
    }

    // --- 3. Build the order from the server-side cart ----------------------
    // Prices, stock, names, images and variants all come from MongoDB. The
    // client body is only a legacy fallback when no persisted cart exists.
    const lines = await buildOrderLines(req.user._id, req.body?.items);
    if (lines.error) {
      return badRequest(res, lines.error, [{ field: 'items', message: lines.error }]);
    }
    const { orderItems, subtotal, shippingFee, total } = lines;
    // Discounts/coupons are not configured yet; the backend always computes
    // the discount itself and never trusts a client-supplied amount.
    const discount = 0;
    const finalTotal = roundMoney(Math.max(0, subtotal + shippingFee - discount));

    if (canUseTransaction()) {
      try {
        session = await mongoose.startSession();
        session.startTransaction();
      } catch {
        // Standalone/unsupported topology: fall back to compensating updates.
        session = null;
      }
    }

    reservation = await reserveStock(orderItems, session);
    if (reservation.error) {
      if (session) await session.abortTransaction();
      return badRequest(res, reservation.error, [
        { field: 'items', message: reservation.error },
      ]);
    }

    const now = new Date();
    const orderData = {
      user: req.user._id,
      orderNumber: generateOrderNumber(),
      ...(requestId ? { requestId } : {}),
      customerDetails,
      items: orderItems,
      subtotal,
      shippingFee,
      discount,
      total: finalTotal,
      shippingAddress: cleanAddress,
      paymentMethod: 'cod',
      paymentStatus: 'pending',
      status: 'pending',
      statusHistory: [
        {
          status: 'pending',
          updatedAt: now,
          updatedBy: 'system',
          note: DEFAULT_STATUS_NOTES.pending,
        },
      ],
    };

    let order;
    try {
      if (session) {
        order = (await Order.create([orderData], { session }))[0];
        await Cart.updateOne(
          { user: req.user._id },
          { $set: { items: [] } },
          { session },
        );
        await session.commitTransaction();
      } else {
        order = await Order.create(orderData);
        // The order is already committed; clearing the cart is best-effort and
        // must not roll back (or double-release) the reserved stock.
        try {
          await Cart.updateOne({ user: req.user._id }, { $set: { items: [] } });
        } catch (cartError) {
          console.error(
            `Failed to clear cart for user ${req.user._id}: ${cartError.message}`,
          );
        }
      }
    } catch (saveError) {
      if (session) {
        try {
          await session.abortTransaction();
        } catch {
          /* transaction already finished */
        }
      } else if (reservation?.reserved?.length) {
        // Release the reservation once and clear it so the outer catch does
        // not release it a second time.
        const reserved = reservation.reserved;
        reservation.reserved = [];
        await releaseStock(reserved);
      }
      // A concurrent duplicate submission may fail with a duplicate-key error
      // or a transaction write conflict. Once our transaction is aborted the
      // winning order is committed, so return it instead of an error.
      if (requestId) {
        const existing = await findExistingOrder(requestId, req.user._id);
        if (existing) {
          return sendOrder(res, 200, 'Order placed successfully.', existing, { duplicate: true });
        }
      }
      throw saveError;
    }

    return sendOrder(res, 201, 'Order placed successfully.', order);
  } catch (error) {
    if (session) {
      try {
        await session.abortTransaction();
      } catch {
        /* transaction already finished */
      }
    } else if (reservation?.reserved) {
      await releaseStock(reservation.reserved);
    }
    // A concurrent duplicate submission may have failed with a transaction
    // write conflict while the winning request was committing; return that
    // order instead of an error once it is visible.
    if (requestId) {
      const existing = await findExistingOrder(requestId, req.user._id);
      if (existing) {
        return sendOrder(res, 200, 'Order placed successfully.', existing, { duplicate: true });
      }
    }
    return next(error);
  } finally {
    if (session) await session.endSession();
  }
};

// GET /api/orders/my-orders (alias: /api/orders/mine)
export const getMyOrders = async (req, res, next) => {
  try {
    const orders = await Order.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .lean();
    return res.status(200).json({
      success: true,
      count: orders.length,
      orders: orders.map(presentOrder),
    });
  } catch (error) {
    return next(error);
  }
};

const ORDER_SORTS = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  total_desc: { total: -1, createdAt: -1 },
  total_asc: { total: 1, createdAt: -1 },
  status: { status: 1, createdAt: -1 },
};

// GET /api/orders/admin/all (aliases: GET /api/orders, GET /api/admin/orders)
export const getAllOrders = async (req, res, next) => {
  try {
    const filter = {};
    const status =
      typeof req.query?.status === 'string' ? req.query.status.trim().toLowerCase() : '';
    if (status && status !== 'all') {
      if (!ORDER_STATUSES.includes(status)) {
        return badRequest(res, 'Please choose a valid order status filter.');
      }
      filter.status = status;
    }

    const query = typeof req.query?.q === 'string' ? req.query.q.trim() : '';
    if (query) {
      const safe = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const pattern = new RegExp(safe, 'i');
      const or = [
        { orderNumber: pattern },
        { 'customerDetails.name': pattern },
        { 'customerDetails.email': pattern },
        { 'customerDetails.phone': pattern },
        { 'shippingAddress.name': pattern },
        { 'shippingAddress.email': pattern },
        { 'shippingAddress.phone': pattern },
        { 'shippingAddress.altPhone': pattern },
        { 'shippingAddress.city': pattern },
        { 'shippingAddress.district': pattern },
        { 'shippingAddress.province': pattern },
        { 'shippingAddress.country': pattern },
      ];
      if (mongoose.isValidObjectId(query)) or.push({ _id: query });
      if (/^[a-f0-9]{4,24}$/i.test(query)) {
        or.push({ $expr: { $regexMatch: { input: { $toString: '$_id' }, regex: query, options: 'i' } } });
      }
      const customers = await User.find({
        $or: [{ name: pattern }, { email: pattern }],
      })
        .select('_id')
        .lean();
      if (customers.length > 0) {
        or.push({ user: { $in: customers.map((customer) => customer._id) } });
      }
      filter.$or = or;
    }

    const rawSort =
      typeof req.query?.sort === 'string' ? req.query.sort.trim().toLowerCase() : 'newest';
    const sortKey = Object.prototype.hasOwnProperty.call(ORDER_SORTS, rawSort)
      ? rawSort
      : 'newest';
    const sort = ORDER_SORTS[sortKey];

    // When no paging parameters are supplied keep the legacy behaviour of
    // returning up to 500 orders; the admin UI always sends page + limit.
    const hasPaging =
      req.query?.page !== undefined || req.query?.limit !== undefined;
    const page = hasPaging
      ? Math.max(1, Number.parseInt(req.query?.page, 10) || 1)
      : 1;
    const limit = hasPaging
      ? Math.min(100, Math.max(1, Number.parseInt(req.query?.limit, 10) || 10))
      : 500;

    const [orders, total] = await Promise.all([
      Order.find(filter)
        .populate('user', 'name email')
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Order.countDocuments(filter),
    ]);

    const pages = Math.max(1, Math.ceil(total / limit));
    return res.status(200).json({
      success: true,
      count: orders.length,
      total,
      page,
      pages,
      limit,
      sort: sortKey,
      orders: orders.map(presentOrder),
    });
  } catch (error) {
    return next(error);
  }
};

// GET /api/orders/admin/stats
export const getOrderStats = async (req, res, next) => {
  try {
    const grouped = await Order.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          revenue: { $sum: '$total' },
        },
      },
    ]);

    const byStatus = Object.fromEntries(ORDER_STATUSES.map((status) => [status, 0]));
    const revenueByStatus = Object.fromEntries(ORDER_STATUSES.map((status) => [status, 0]));
    let totalOrders = 0;

    for (const row of grouped) {
      totalOrders += row.count;
      if (Object.prototype.hasOwnProperty.call(byStatus, row._id)) {
        byStatus[row._id] = row.count;
        revenueByStatus[row._id] = roundMoney(row.revenue);
      }
    }

    // Revenue excludes cancelled orders.
    const totalRevenue = roundMoney(
      ORDER_STATUSES.filter((status) => status !== 'cancelled').reduce(
        (sum, status) => sum + revenueByStatus[status],
        0,
      ),
    );

    return res.status(200).json({
      success: true,
      stats: {
        totalOrders,
        byStatus,
        revenueByStatus,
        totalRevenue,
        deliveredRevenue: revenueByStatus.delivered,
        pending: byStatus.pending,
        confirmed: byStatus.confirmed,
        processing: byStatus.processing,
        shipped: byStatus.shipped,
        outForDelivery: byStatus.out_for_delivery,
        delivered: byStatus.delivered,
        cancelled: byStatus.cancelled,
      },
    });
  } catch (error) {
    return next(error);
  }
};

// GET /api/orders/:id (owner or admin) and GET /api/orders/admin/:id (admin)
export const getOrderById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return badRequest(res, 'Invalid order ID.');
    }
    const order = await Order.findById(id).populate('user', 'name email').lean();
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }
    const ownerId = order.user?._id?.toString?.() ?? order.user?.toString?.();
    const isOwner = ownerId === req.user._id.toString();
    if (!isOwner && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }
    return res.status(200).json({ success: true, order: presentOrder(order) });
  } catch (error) {
    return next(error);
  }
};

// PATCH /api/orders/admin/:id/status (admin; legacy PUT/PATCH aliases kept)
export const updateOrderStatus = async (req, res, next) => {
  let reservation = null;
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return badRequest(res, 'Invalid order ID.');
    }
    const status = typeof req.body?.status === 'string' ? req.body.status.trim().toLowerCase() : '';
    if (!ORDER_STATUSES.includes(status)) {
      return badRequest(res, 'Please choose a valid order status.', [
        { field: 'status', message: 'Please choose a valid order status.' },
      ]);
    }
    const rawNote = typeof req.body?.note === 'string' ? req.body.note.trim() : '';
    if (rawNote.length > 500) {
      return badRequest(res, 'Status note must be 500 characters or fewer.', [
        { field: 'note', message: 'Status note must be 500 characters or fewer.' },
      ]);
    }

    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    const currentStatus = order.status;

    if (currentStatus === status) {
      await order.populate('user', 'name email');
      return res.status(200).json({
        success: true,
        message: 'Order status unchanged.',
        order: presentOrder(order),
      });
    }

    // Admins can set any order status directly (for example jump from Pending
    // to Delivered without stepping through every intermediate status). Stock
    // is adjusted only when crossing the "cancelled" boundary: cancelling
    // returns items to stock, reopening a cancelled order reserves them again.
    const cancelling = currentStatus !== 'cancelled' && status === 'cancelled';
    const reopeningCancelled = currentStatus === 'cancelled' && status !== 'cancelled';

    if (reopeningCancelled) {
      const reserveResult = await reserveStock(order.items ?? []);
      if (reserveResult.error) {
        return res.status(409).json({
          success: false,
          message: `Cannot reopen this order: ${reserveResult.error}`,
        });
      }
      reservation = reserveResult;
    }

    // Keep payment status consistent even if the stored status was edited
    // directly in MongoDB without touching paymentStatus.
    const rawPaymentStatus = order.paymentStatus ?? 'pending';
    const effectivePaymentStatus =
      currentStatus === 'delivered' && rawPaymentStatus !== 'paid'
        ? 'paid'
        : currentStatus === 'cancelled' && rawPaymentStatus === 'paid'
          ? 'refunded'
          : rawPaymentStatus;

    const paymentUpdate = {};
    if (status === 'delivered') {
      if (effectivePaymentStatus !== 'paid') {
        paymentUpdate.paymentStatus = 'paid';
      }
    } else if (status === 'cancelled') {
      if (effectivePaymentStatus === 'paid') {
        paymentUpdate.paymentStatus = 'refunded';
      }
    } else if (currentStatus === 'delivered' && effectivePaymentStatus === 'paid') {
      // Moving a delivered order back to an in-progress status means the COD
      // payment has not been collected.
      paymentUpdate.paymentStatus = 'pending';
    } else if (reopeningCancelled && effectivePaymentStatus === 'refunded') {
      paymentUpdate.paymentStatus = 'pending';
    }

    // Legacy orders saved before statusHistory existed get their earlier
    // milestones seeded into the history in the same atomic update.
    const historyEntries = [
      ...(Array.isArray(order.statusHistory) && order.statusHistory.length > 0
        ? []
        : buildStatusHistory(order)),
      {
        status,
        updatedAt: new Date(),
        updatedBy: 'admin',
        updatedByUser: req.user._id,
        note: rawNote || DEFAULT_STATUS_NOTES[status] || `Status updated to ${statusLabel(status)}.`,
      },
    ];

    // Atomically claim the transition from the status we just read. Only the
    // request that wins this conditional update may adjust stock, so two
    // concurrent requests can never restore or reserve the same items twice.
    const updated = await Order.findOneAndUpdate(
      { _id: order._id, status: currentStatus },
      {
        $set: { status, ...paymentUpdate },
        $push: { statusHistory: { $each: historyEntries } },
      },
      { returnDocument: 'after' },
    ).populate('user', 'name email');

    if (!updated) {
      if (reservation?.reserved?.length) {
        const reserved = reservation.reserved;
        reservation.reserved = [];
        await releaseStock(reserved);
      }
      const latest = await Order.findById(order._id).populate('user', 'name email');
      if (!latest) {
        return res.status(404).json({ success: false, message: 'Order not found.' });
      }
      if (latest.status === status) {
        return res.status(200).json({
          success: true,
          message: 'Order status unchanged.',
          order: presentOrder(latest),
        });
      }
      return res.status(409).json({
        success: false,
        message: 'The order status changed in another request. Please refresh and try again.',
      });
    }

    // The reopened order is saved with its stock reserved; keep it.
    if (reopeningCancelled && reservation) {
      reservation.reserved = [];
    }

    // Stock is returned exactly once, after this request has atomically won
    // the transition into "cancelled".
    if (cancelling) {
      await restoreStock(updated.items ?? []);
    }

    return res.status(200).json({
      success: true,
      message: 'Order status updated successfully.',
      order: presentOrder(updated),
    });
  } catch (error) {
    if (reservation?.reserved?.length) {
      const reserved = reservation.reserved;
      reservation.reserved = [];
      try {
        await releaseStock(reserved);
      } catch {
        /* best-effort rollback */
      }
    }
    return next(error);
  }
};

// PATCH /api/orders/:id/cancel (logged-in customer, own orders only)
export const cancelOrder = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return badRequest(res, 'Invalid order ID.');
    }
    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    const ownerId = order.user?._id?.toString?.() ?? order.user?.toString?.();
    if (ownerId !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only cancel your own orders.',
      });
    }

    const currentStatus = order.status;
    if (currentStatus === 'cancelled') {
      return res.status(409).json({
        success: false,
        message: 'This order has already been cancelled.',
      });
    }
    if (currentStatus === 'delivered') {
      return res.status(409).json({
        success: false,
        message: 'Delivered orders cannot be cancelled.',
      });
    }
    const allowedNext = ORDER_STATUS_TRANSITIONS[currentStatus] ?? [];
    if (!allowedNext.includes('cancelled')) {
      return res.status(409).json({
        success: false,
        message: `Orders that are ${statusLabel(currentStatus).toLowerCase()} can no longer be cancelled.`,
      });
    }

    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
    if (reason.length > 500) {
      return badRequest(res, 'Cancellation reason must be 500 characters or fewer.', [
        { field: 'reason', message: 'Cancellation reason must be 500 characters or fewer.' },
      ]);
    }

    const paymentUpdate =
      order.paymentStatus === 'paid' ? { paymentStatus: 'refunded' } : {};
    const historyEntries = [
      ...(Array.isArray(order.statusHistory) && order.statusHistory.length > 0
        ? []
        : buildStatusHistory(order)),
      {
        status: 'cancelled',
        updatedAt: new Date(),
        updatedBy: 'customer',
        updatedByUser: req.user._id,
        note: reason || 'Order cancelled by customer.',
      },
    ];

    // Conditional update ensures two concurrent cancel requests cannot both
    // succeed (and therefore cannot restore stock twice).
    const updated = await Order.findOneAndUpdate(
      { _id: order._id, user: req.user._id, status: currentStatus },
      {
        $set: { status: 'cancelled', ...paymentUpdate },
        $push: { statusHistory: { $each: historyEntries } },
      },
      { returnDocument: 'after' },
    ).populate('user', 'name email');

    if (!updated) {
      const latest = await Order.findById(order._id).populate('user', 'name email');
      if (!latest) {
        return res.status(404).json({ success: false, message: 'Order not found.' });
      }
      if (latest.status === 'cancelled') {
        return res.status(200).json({
          success: true,
          message: 'Order is already cancelled.',
          order: presentOrder(latest),
        });
      }
      return res.status(409).json({
        success: false,
        message: 'The order status changed in another request. Please refresh and try again.',
      });
    }

    // Return reserved quantities to stock exactly once.
    await restoreStock(updated.items ?? []);

    return res.status(200).json({
      success: true,
      message: 'Order cancelled successfully. The items have been returned to stock.',
      order: presentOrder(updated),
    });
  } catch (error) {
    return next(error);
  }
};

export { ORDER_STATUSES, PAYMENT_STATUSES, presentOrder };
