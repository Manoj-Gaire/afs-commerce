import mongoose from 'mongoose';
import Product, { PRODUCT_CATEGORIES } from '../models/Product.js';
import { getImageUrl } from '../utils/productImages.js';
import {
  FREE_SHIPPING_THRESHOLD_NPR,
  SHIPPING_FEE_NPR,
  computeDeliveryCharge,
} from '../config/shipping.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const badRequest = (res, message, errors) =>
  res.status(400).json({ success: false, message, ...(errors ? { errors } : {}) });

/**
 * Validate a checkout cart without creating an order.
 *
 * POST /api/checkout/validate
 *
 * Body: { items: [{ productId, quantity, selectedSize, selectedColor }] }
 *
 * Returns: { items: [{ product, quantity, price, selectedSize, selectedColor, subtotal }],
 *            subtotal, shippingFee, total }
 *
 * This endpoint performs server-side price and stock validation. The client
 * must never be trusted to submit prices or totals.
 */
export const validateCheckout = async (req, res, next) => {
  try {
    const { items, shippingAddress } = req.body ?? {};

    if (!Array.isArray(items) || items.length === 0) {
      return badRequest(res, 'Your cart is empty. Add at least one item.', [
        { field: 'items', message: 'Your cart is empty.' },
      ]);
    }

    // Validate shipping information only when an address is actually supplied.
    // The validate endpoint is primarily for cart/price/stock validation;
    // shipping is validated again at order creation (Step 3).
    let cleanAddress = {
      name: '',
      email: '',
      phone: '',
      province: '',
      district: '',
      address: '',
      city: '',
      country: '',
      instructions: '',
    };

    if (shippingAddress && typeof shippingAddress === 'object') {
      cleanAddress = {
        name: typeof shippingAddress.name === 'string' ? shippingAddress.name.trim() : '',
        email: typeof shippingAddress.email === 'string' ? shippingAddress.email.trim().toLowerCase() : '',
        phone: typeof shippingAddress.phone === 'string' ? shippingAddress.phone.trim() : '',
        province: typeof shippingAddress.province === 'string' ? shippingAddress.province.trim() : '',
        district: typeof shippingAddress.district === 'string' ? shippingAddress.district.trim() : '',
        address: typeof shippingAddress.address === 'string' ? shippingAddress.address.trim() : '',
        city: typeof shippingAddress.city === 'string' ? shippingAddress.city.trim() : '',
        country: typeof shippingAddress.country === 'string' ? shippingAddress.country.trim() : '',
        instructions:
          typeof shippingAddress.instructions === 'string'
            ? shippingAddress.instructions.trim()
            : '',
      };

      const shippingErrors = [];

      const requiredFields = [
        ['name', 'Full name'],
        ['email', 'Email address'],
        ['phone', 'Phone number'],
        ['province', 'Province'],
        ['district', 'District'],
        ['address', 'Delivery address'],
        ['city', 'City'],
      ];
      for (const [field, label] of requiredFields) {
        if (!cleanAddress[field]) {
          shippingErrors.push({
            field: `shippingAddress.${field}`,
            message: `${label} is required.`,
          });
        }
      }

      const maxLengths = [
        ['name', 'Full name', 80],
        ['email', 'Email address', 120],
        ['phone', 'Phone number', 30],
        ['province', 'Province', 80],
        ['district', 'District', 80],
        ['address', 'Delivery address', 250],
        ['city', 'City', 80],
        ['country', 'Country', 80],
        ['instructions', 'Delivery instructions', 500],
      ];
      for (const [field, label, max] of maxLengths) {
        if (cleanAddress[field].length > max) {
          shippingErrors.push({
            field: `shippingAddress.${field}`,
            message: `${label} must be ${max} characters or fewer.`,
          });
        }
      }

      if (cleanAddress.email && !EMAIL_PATTERN.test(cleanAddress.email)) {
        shippingErrors.push({
          field: 'shippingAddress.email',
          message: 'Please enter a valid email address.',
        });
      }

      const digits = cleanAddress.phone.replace(/\D/g, '');
      if (cleanAddress.phone && digits.length < 7) {
        shippingErrors.push({
          field: 'shippingAddress.phone',
          message: 'Please enter a valid phone number.',
        });
      }

      if (shippingErrors.length > 0) {
        return badRequest(res, 'Please correct the shipping information.', shippingErrors);
      }
    }

    const merged = new Map();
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
        productId,
        quantity: (merged.get(key)?.quantity ?? 0) + quantity,
        selectedSize,
        selectedColor,
      });
    }

    // Fetch all products from the database in one query.
    const productIds = [...merged.keys()].map((k) => k.split('|')[0]);
    const uniqueProductIds = [...new Set(productIds)];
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

    for (const [key, { productId, quantity, selectedSize, selectedColor }] of merged.entries()) {
      const product = byId.get(productId);

      // Product deleted or deactivated.
      if (!product) {
        return res.status(404).json({
          success: false,
          message: 'One of the products in your cart no longer exists.',
        });
      }

      // Out of stock.
      if (product.stock <= 0) {
        return badRequest(res, `"${product.name}" is out of stock.`, [
          {
            field: 'items',
            message: `"${product.name}" is out of stock.`,
          },
        ]);
      }

      // Insufficient stock for the requested quantity.
      if (product.stock < quantity) {
        return badRequest(
          res,
          `Insufficient stock for "${product.name}". Only ${product.stock} available.`,
          [
            {
              field: 'items',
              message: `Insufficient stock for "${product.name}". Only ${product.stock} available.`,
            },
          ],
        );
      }

      // Price is always read from the database, never trusted from the client.
      const itemSubtotal = product.price * quantity;
      subtotal += itemSubtotal;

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
        stock: product.stock,
      });
    }

    const shippingFee = computeDeliveryCharge(subtotal);
    const total = subtotal + shippingFee;

    return res.status(200).json({
      success: true,
      items: validatedItems,
      subtotal,
      shippingFee,
      total,
      shippingAddress: cleanAddress,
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