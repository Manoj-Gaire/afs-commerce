import mongoose from 'mongoose';
import Product, { PRODUCT_CATEGORIES } from '../models/Product.js';
import { getImageUrl } from '../utils/productImages.js';
import {
  FREE_SHIPPING_THRESHOLD_NPR,
  computeDeliveryCharge,
} from '../config/shipping.js';
import {
  roundMoney,
  validateCustomerAndShipping,
} from '../utils/orderValidation.js';

const badRequest = (res, message, errors) =>
  res.status(400).json({ success: false, message, ...(errors ? { errors } : {}) });

const EMPTY_ADDRESS = {
  name: '',
  email: '',
  phone: '',
  altPhone: '',
  province: '',
  district: '',
  address: '',
  landmark: '',
  city: '',
  country: '',
  instructions: '',
};

/**
 * Validate a checkout cart without creating an order.
 *
 * POST /api/checkout/validate
 *
 * Body: { items: [{ productId, quantity, selectedSize, selectedColor }],
 *         shippingAddress?: { name, email, phone, altPhone, province,
 *                            district, city, address, landmark, country,
 *                            instructions } }
 *
 * Returns: { items: [{ product, productId, name, price, quantity,
 *                      selectedSize, selectedColor, image, subtotal, stock }],
 *            subtotal, shippingFee, discount, total, shippingAddress,
 *            customerDetails, freeShippingThreshold, amountToFreeShipping }
 *
 * This endpoint performs server-side price, variant and stock validation.
 * The client must never be trusted to submit prices or totals.
 */
export const validateCheckout = async (req, res, next) => {
  try {
    const { items, shippingAddress } = req.body ?? {};

    if (!Array.isArray(items) || items.length === 0) {
      return badRequest(res, 'Your cart is empty. Add at least one item.', [
        { field: 'items', message: 'Your cart is empty.' },
      ]);
    }
    if (items.length > 100) {
      return badRequest(res, 'An order can contain at most 100 distinct products.', [
        { field: 'items', message: 'An order can contain at most 100 distinct products.' },
      ]);
    }

    // Validate customer + shipping information only when an address is
    // actually supplied. The validate endpoint is also used for cart-only
    // validation; shipping is validated again at order creation.
    let cleanAddress = { ...EMPTY_ADDRESS };
    let customerDetails = { name: '', email: '', phone: '', altPhone: '' };

    if (shippingAddress !== undefined && shippingAddress !== null) {
      const validation = validateCustomerAndShipping(shippingAddress);
      if (validation.errors.length > 0) {
        return badRequest(
          res,
          'Please correct the customer and shipping information.',
          validation.errors,
        );
      }
      cleanAddress = validation.shippingAddress;
      customerDetails = validation.customerDetails;
    }

    const merged = new Map();
    const totalsByProduct = new Map();
    for (const raw of items) {
      const productId = raw?.productId ?? raw?.id ?? raw?.product;
      const quantity = Number(raw?.quantity ?? 1);
      const selectedSize = String(raw?.selectedSize ?? '');
      const selectedColor = String(raw?.selectedColor ?? '');

      if (!productId || !mongoose.isValidObjectId(String(productId))) {
        return badRequest(res, 'One of the cart items has an invalid product ID.', [
          { field: 'items', message: 'Invalid product ID.' },
        ]);
      }
      if (!Number.isInteger(quantity) || quantity < 1) {
        return badRequest(res, 'Quantities must be whole numbers of at least 1.', [
          { field: 'items', message: 'Invalid quantity.' },
        ]);
      }

      const key = `${String(productId)}|${selectedSize}|${selectedColor}`;
      merged.set(key, {
        productId: String(productId),
        quantity: (merged.get(key)?.quantity ?? 0) + quantity,
        selectedSize,
        selectedColor,
      });
      totalsByProduct.set(
        String(productId),
        (totalsByProduct.get(String(productId)) ?? 0) + quantity,
      );
    }

    // Fetch all products from the database in one query.
    const uniqueProductIds = [...totalsByProduct.keys()];
    const products = await Product.find({
      _id: { $in: uniqueProductIds },
    }).lean();

    const byId = new Map(
      products
        .filter((p) => PRODUCT_CATEGORIES.includes(p.category) && p.isActive !== false)
        .map((p) => [p._id.toString(), p]),
    );

    const validatedItems = [];
    let subtotal = 0;

    for (const [, { productId, quantity, selectedSize, selectedColor }] of merged.entries()) {
      const product = byId.get(productId);

      // Product deleted, deactivated or invalid category.
      if (!product) {
        return res.status(404).json({
          success: false,
          message: 'One of the products in your cart no longer exists.',
        });
      }

      // Selected variants must exist on the product.
      if (
        Array.isArray(product.sizes) &&
        product.sizes.length > 0 &&
        selectedSize &&
        !product.sizes.includes(selectedSize)
      ) {
        const message = `"${selectedSize}" is not an available size for "${product.name}".`;
        return badRequest(res, message, [{ field: 'items', message }]);
      }
      if (
        Array.isArray(product.colors) &&
        product.colors.length > 0 &&
        selectedColor &&
        !product.colors.includes(selectedColor)
      ) {
        const message = `"${selectedColor}" is not an available colour for "${product.name}".`;
        return badRequest(res, message, [{ field: 'items', message }]);
      }

      const available = Number(product.stock) || 0;
      const requested = totalsByProduct.get(productId) ?? quantity;

      // Out of stock.
      if (available <= 0) {
        const message = `"${product.name}" is out of stock.`;
        return badRequest(res, message, [{ field: 'items', message }]);
      }

      // Insufficient stock for the total requested across all variants.
      if (available < requested) {
        const message = `Insufficient stock for "${product.name}". Only ${available} available.`;
        return badRequest(res, message, [{ field: 'items', message }]);
      }

      // Price is always read from the database, never trusted from the client.
      const itemSubtotal = roundMoney(product.price * quantity);
      subtotal = roundMoney(subtotal + itemSubtotal);

      validatedItems.push({
        product: product._id,
        productId: product._id.toString(),
        name: product.name,
        price: product.price,
        quantity,
        selectedSize,
        selectedColor,
        image: getImageUrl(product.images?.[0]),
        subtotal: itemSubtotal,
        stock: available,
      });
    }

    const shippingFee = computeDeliveryCharge(subtotal);
    // Discounts/coupons are not configured yet, so the server-computed
    // discount is always zero.
    const discount = 0;
    const total = roundMoney(Math.max(0, subtotal + shippingFee - discount));

    return res.status(200).json({
      success: true,
      items: validatedItems,
      subtotal,
      shippingFee,
      shippingCost: shippingFee,
      discount,
      total,
      totalAmount: total,
      shippingAddress: cleanAddress,
      customerDetails,
      freeShippingThreshold: FREE_SHIPPING_THRESHOLD_NPR,
      amountToFreeShipping:
        subtotal >= FREE_SHIPPING_THRESHOLD_NPR
          ? 0
          : FREE_SHIPPING_THRESHOLD_NPR - subtotal,
    });
  } catch (error) {
    return next(error);
  }
};

export default { validateCheckout };
