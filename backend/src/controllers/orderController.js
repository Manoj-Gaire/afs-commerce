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

export { FREE_SHIPPING_THRESHOLD_NPR };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Only forward, step-by-step fulfilment transitions are allowed. Any
// non-terminal order may be cancelled; delivered and cancelled are terminal.
const ORDER_STATUS_TRANSITIONS = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered', 'cancelled'],
  delivered: [],
  cancelled: [],
};

const badRequest = (res, message, errors) =>
  res.status(400).json({ success: false, message, ...(errors ? { errors } : {}) });

const roundMoney = (value) => Math.round(value * 100) / 100;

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
};

/** Compensating action that returns reserved quantities to stock. */
const releaseStock = async (items) => {
  if (!items || items.length === 0) return;
  await Promise.all(
    items.map((item) =>
      Product.updateOne(
        { _id: item.product },
        { $inc: { stock: item.quantity, soldCount: -item.quantity } },
      ),
    ),
  );
};

const sendOrder = (res, status, message, order, extra = {}) =>
  res.status(status).json({ success: true, message, order, ...extra });

// POST /api/orders
export const createOrder = async (req, res, next) => {
  let session = null;
  let reservation = null;
  try {
    const { shippingAddress, paymentMethod } = req.body ?? {};
    const errors = [];

    // --- 1. Validate delivery information ---------------------------------
    const cleanAddress = {
      name: typeof shippingAddress?.name === 'string' ? shippingAddress.name.trim() : '',
      email: typeof shippingAddress?.email === 'string' ? shippingAddress.email.trim().toLowerCase() : '',
      phone: typeof shippingAddress?.phone === 'string' ? shippingAddress.phone.trim() : '',
      province: typeof shippingAddress?.province === 'string' ? shippingAddress.province.trim() : '',
      district: typeof shippingAddress?.district === 'string' ? shippingAddress.district.trim() : '',
      city: typeof shippingAddress?.city === 'string' ? shippingAddress.city.trim() : '',
      address: typeof shippingAddress?.address === 'string' ? shippingAddress.address.trim() : '',
      country:
        typeof shippingAddress?.country === 'string' && shippingAddress.country.trim()
          ? shippingAddress.country.trim()
          : 'Nepal',
      instructions:
        typeof shippingAddress?.instructions === 'string'
          ? shippingAddress.instructions.trim()
          : '',
    };
    for (const [field, label] of Object.entries({
      name: 'Full name',
      email: 'Email address',
      phone: 'Phone number',
      province: 'Province',
      district: 'District',
      city: 'City',
      address: 'Delivery address',
    })) {
      if (!cleanAddress[field]) {
        errors.push({ field: `shippingAddress.${field}`, message: `${label} is required.` });
      }
    }
    for (const [field, label, max] of [
      ['name', 'Full name', 80],
      ['email', 'Email address', 120],
      ['phone', 'Phone number', 30],
      ['province', 'Province', 80],
      ['district', 'District', 80],
      ['city', 'City', 80],
      ['address', 'Delivery address', 250],
      ['country', 'Country', 80],
      ['instructions', 'Delivery instructions', 500],
    ]) {
      if (cleanAddress[field].length > max) {
        errors.push({
          field: `shippingAddress.${field}`,
          message: `${label} must be ${max} characters or fewer.`,
        });
      }
    }
    if (cleanAddress.email && cleanAddress.email.length <= 120 && !EMAIL_PATTERN.test(cleanAddress.email)) {
      errors.push({ field: 'shippingAddress.email', message: 'Please enter a valid email address.' });
    }
    if (cleanAddress.phone && cleanAddress.phone.replace(/\D/g, '').length < 7) {
      errors.push({ field: 'shippingAddress.phone', message: 'Please enter a valid phone number.' });
    }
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
    const requestId = clientRequestId ? `${req.user._id}:${clientRequestId}` : '';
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

    const orderData = {
      user: req.user._id,
      orderNumber: generateOrderNumber(),
      ...(requestId ? { requestId } : {}),
      items: orderItems,
      subtotal,
      shippingFee,
      total,
      shippingAddress: cleanAddress,
      paymentMethod: 'cod',
      paymentStatus: 'pending',
      status: 'pending',
    };

    let order;
    try {
      order = session
        ? (await Order.create([orderData], { session }))[0]
        : await Order.create(orderData);

      if (session) {
        await Cart.updateOne(
          { user: req.user._id },
          { $set: { items: [] } },
          { session },
        );
        await session.commitTransaction();
      } else {
        await Cart.updateOne({ user: req.user._id }, { $set: { items: [] } });
      }
    } catch (saveError) {
      if (session) await session.abortTransaction();
      else await releaseStock(reservation.reserved);
      if (saveError?.code === 11000 && requestId) {
        const existing = await Order.findOne({ requestId, user: req.user._id });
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
      } catch {}
    } else if (reservation?.reserved) {
      await releaseStock(reservation.reserved);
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
    return res.status(200).json({ success: true, count: orders.length, orders });
  } catch (error) {
    return next(error);
  }
};

// GET /api/admin/orders (alias: GET /api/orders as admin)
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
        { 'shippingAddress.name': pattern },
        { 'shippingAddress.email': pattern },
        { 'shippingAddress.phone': pattern },
        { 'shippingAddress.city': pattern },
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

    const orders = await Order.find(filter)
      .populate('user', 'name email')
      .sort({ createdAt: -1 })
      .limit(500)
      .lean();
    return res.status(200).json({ success: true, count: orders.length, orders });
  } catch (error) {
    return next(error);
  }
};

// GET /api/orders/:id (owner or admin)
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
    const isOwner = order.user?._id?.toString() === req.user._id.toString();
    if (!isOwner && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }
    return res.status(200).json({ success: true, order });
  } catch (error) {
    return next(error);
  }
};

// PUT /api/admin/orders/:id/status (admin; PATCH alias kept for compatibility)
export const updateOrderStatus = async (req, res, next) => {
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
    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    const currentStatus = order.status;
    const statusTitle = (value) =>
      typeof value === 'string' && value ? value.charAt(0).toUpperCase() + value.slice(1) : '';

    if (currentStatus === status) {
      await order.populate('user', 'name email');
      return res.status(200).json({
        success: true,
        message: 'Order status unchanged.',
        order,
      });
    }

    if (currentStatus === 'cancelled') {
      return res.status(409).json({
        success: false,
        message: 'A cancelled order cannot be reopened. Please ask the customer to place a new order.',
      });
    }
    if (currentStatus === 'delivered') {
      return res.status(409).json({
        success: false,
        message:
          status === 'cancelled'
            ? 'Delivered orders cannot be cancelled.'
            : 'Delivered orders are final and cannot be changed.',
      });
    }

    const allowedNext = ORDER_STATUS_TRANSITIONS[currentStatus] ?? [];
    if (!allowedNext.includes(status)) {
      return res.status(409).json({
        success: false,
        message: `Invalid status transition from ${statusTitle(currentStatus)} to ${statusTitle(status)}.`,
      });
    }

    const paymentUpdate = {};
    if (
      status === 'delivered' &&
      order.paymentMethod === 'cod' &&
      (order.paymentStatus ?? 'pending') === 'pending'
    ) {
      paymentUpdate.paymentStatus = 'paid';
    }
    if (status === 'cancelled' && order.paymentStatus === 'paid') {
      paymentUpdate.paymentStatus = 'refunded';
    }

    // Atomically claim the transition from the status we just read. Only the
    // request that wins this conditional update may restore stock, so two
    // concurrent cancel requests can never restore the same items twice.
    const updated = await Order.findOneAndUpdate(
      { _id: order._id, status: currentStatus },
      { $set: { status, ...paymentUpdate } },
      { returnDocument: 'after' },
    ).populate('user', 'name email');

    if (!updated) {
      const latest = await Order.findById(order._id).populate('user', 'name email');
      if (!latest) {
        return res.status(404).json({ success: false, message: 'Order not found.' });
      }
      if (latest.status === status) {
        return res.status(200).json({
          success: true,
          message: 'Order status unchanged.',
          order: latest,
        });
      }
      return res.status(409).json({
        success: false,
        message: 'The order status changed in another request. Please refresh and try again.',
      });
    }

    // Stock is returned exactly once, after this request has atomically won
    // the transition into "cancelled".
    if (status === 'cancelled') {
      await Promise.all(
        (updated.items ?? []).map((item) =>
          Product.updateOne(
            { _id: item.product },
            { $inc: { stock: item.quantity, soldCount: -item.quantity } },
          ),
        ),
      );
    }

    return res.status(200).json({
      success: true,
      message: 'Order status updated successfully.',
      order: updated,
    });
  } catch (error) {
    return next(error);
  }
};

export { ORDER_STATUSES, PAYMENT_STATUSES };
