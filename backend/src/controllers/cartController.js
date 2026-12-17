import mongoose from 'mongoose';
import Cart from '../models/Cart.js';
import Product, { PRODUCT_CATEGORIES } from '../models/Product.js';

const badRequest = (res, message, errors) =>
  res.status(400).json({ success: false, message, ...(errors ? { errors } : {}) });

/**
 * Build a stable cart-line key that accounts for product + size + colour.
 * Two lines are the same variant only when all three match.
 */
function cartLineKey(productId, selectedSize = '', selectedColor = '') {
  return `${String(productId)}|${String(selectedSize ?? '')}|${String(selectedColor ?? '')}`;
}

/**
 * Validate a client item list ([{ productId, quantity, selectedSize, selectedColor }]),
 * merge duplicate lines, drop products that no longer exist or are out of stock,
 * and cap quantities at the product's current stock.
 */
const sanitizeItems = async (rawItems) => {
  const merged = new Map();
  for (const raw of rawItems) {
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
    merged.set(key, {
      productId,
      quantity: (merged.get(key)?.quantity ?? 0) + quantity,
      selectedSize,
      selectedColor,
    });
  }

  if (merged.size === 0) return { items: [] };

  const productIds = [...merged.keys()].map((k) => k.split('|')[0]);
  const uniqueProductIds = [...new Set(productIds)];
  const products = await Product.find({ _id: { $in: uniqueProductIds } }).lean();
  const byId = new Map(
    products
      .filter((p) => PRODUCT_CATEGORIES.includes(p.category) && p.isActive !== false)
      .map((p) => [p._id.toString(), p]),
  );

  const items = [];
  for (const [key, { productId, quantity, selectedSize, selectedColor }] of merged.entries()) {
    const product = byId.get(productId);
    if (!product || product.stock <= 0) continue;
    items.push({
      product: productId,
      quantity: Math.min(quantity, product.stock),
      selectedSize,
      selectedColor,
    });
  }
  return { items };
};

const populateCart = async (cart) => {
  if (!cart) return { items: [] };
  await cart.populate('items.product');
  // Drop lines whose product was deleted (populate yields null).
  const before = cart.items.length;
  cart.items = cart.items.filter((item) => item.product);
  if (cart.items.length !== before) await cart.save();
  return cart;
};

const getOrCreateCart = async (userId) => {
  let cart = await Cart.findOne({ user: userId });
  if (!cart) cart = await Cart.create({ user: userId, items: [] });
  return cart;
};

// GET /api/cart
export const getCart = async (req, res, next) => {
  try {
    const cart = await getOrCreateCart(req.user._id);
    const populated = await populateCart(cart);
    return res.status(200).json({ success: true, cart: populated });
  } catch (error) {
    return next(error);
  }
};

// PUT /api/cart — replace the whole cart (used by the client sync).
export const syncCart = async (req, res, next) => {
  try {
    const rawItems = req.body?.items;
    if (!Array.isArray(rawItems)) {
      return badRequest(res, 'Cart items must be an array.', [
        { field: 'items', message: 'Cart items must be an array.' },
      ]);
    }
    const { items, error } = await sanitizeItems(rawItems);
    if (error) {
      return badRequest(res, error, [{ field: 'items', message: error }]);
    }
    const cart = await getOrCreateCart(req.user._id);
    cart.items = items;
    await cart.save();
    const populated = await populateCart(cart);
    return res.status(200).json({ success: true, cart: populated });
  } catch (error) {
    return next(error);
  }
};

// POST /api/cart/items — add one product.
export const addCartItem = async (req, res, next) => {
  try {
    const productId = req.body?.productId ?? req.body?.id ?? req.body?.product;
    const quantity = Number(req.body?.quantity ?? 1);
    const selectedSize = String(req.body?.selectedSize ?? '');
    const selectedColor = String(req.body?.selectedColor ?? '');
    if (!productId || !mongoose.isValidObjectId(String(productId))) {
      return badRequest(res, 'A valid product ID is required.', [
        { field: 'productId', message: 'A valid product ID is required.' },
      ]);
    }
    if (!Number.isInteger(quantity) || quantity < 1) {
      return badRequest(res, 'Quantity must be a whole number of at least 1.', [
        { field: 'quantity', message: 'Quantity must be a whole number of at least 1.' },
      ]);
    }
    const product = await Product.findById(productId).lean();
    if (!product || !PRODUCT_CATEGORIES.includes(product.category) || product.isActive === false) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }
    if (product.stock <= 0) {
      return badRequest(res, 'This product is out of stock.', [
        { field: 'items', message: 'This product is out of stock.' },
      ]);
    }

    const cart = await getOrCreateCart(req.user._id);
    const existing = cart.items.find(
      (item) =>
        item.product.toString() === String(productId) &&
        String(item.selectedSize ?? '') === selectedSize &&
        String(item.selectedColor ?? '') === selectedColor,
    );
    if (existing) {
      existing.quantity = Math.min(existing.quantity + quantity, product.stock);
    } else {
      cart.items.push({
        product: product._id,
        quantity: Math.min(quantity, product.stock),
        selectedSize,
        selectedColor,
      });
    }
    await cart.save();
    const populated = await populateCart(cart);
    return res.status(200).json({ success: true, cart: populated });
  } catch (error) {
    return next(error);
  }
};

// PATCH /api/cart/items/:productId — set quantity (0 removes the line).
export const updateCartItem = async (req, res, next) => {
  try {
    const { productId } = req.params;
    const quantity = Number(req.body?.quantity);
    const selectedSize = String(req.body?.selectedSize ?? '');
    const selectedColor = String(req.body?.selectedColor ?? '');
    if (!mongoose.isValidObjectId(productId)) {
      return badRequest(res, 'Invalid product ID.');
    }
    if (!Number.isInteger(quantity) || quantity < 0) {
      return badRequest(res, 'Quantity must be a whole number of 0 or more.', [
        { field: 'quantity', message: 'Quantity must be a whole number of 0 or more.' },
      ]);
    }

    const cart = await getOrCreateCart(req.user._id);
    if (quantity === 0) {
      cart.items = cart.items.filter(
        (item) =>
          item.product.toString() !== productId ||
          String(item.selectedSize ?? '') !== selectedSize ||
          String(item.selectedColor ?? '') !== selectedColor,
      );
    } else {
      const product = await Product.findById(productId).lean();
      if (!product || !PRODUCT_CATEGORIES.includes(product.category) || product.isActive === false) {
        return res.status(404).json({ success: false, message: 'Product not found.' });
      }
      const existing = cart.items.find(
        (item) =>
          item.product.toString() === productId &&
          String(item.selectedSize ?? '') === selectedSize &&
          String(item.selectedColor ?? '') === selectedColor,
      );
      if (!existing) {
        return res.status(404).json({ success: false, message: 'Item is not in your cart.' });
      }
      existing.quantity = Math.min(quantity, product.stock);
      if (existing.quantity <= 0) {
        cart.items = cart.items.filter(
          (item) =>
            item.product.toString() !== productId ||
            String(item.selectedSize ?? '') !== selectedSize ||
            String(item.selectedColor ?? '') !== selectedColor,
        );
      }
    }
    await cart.save();
    const populated = await populateCart(cart);
    return res.status(200).json({ success: true, cart: populated });
  } catch (error) {
    return next(error);
  }
};

// DELETE /api/cart/items/:productId
export const removeCartItem = async (req, res, next) => {
  try {
    const { productId } = req.params;
    const selectedSize = String(req.body?.selectedSize ?? '');
    const selectedColor = String(req.body?.selectedColor ?? '');
    if (!mongoose.isValidObjectId(productId)) {
      return badRequest(res, 'Invalid product ID.');
    }
    const cart = await getOrCreateCart(req.user._id);
    cart.items = cart.items.filter(
      (item) =>
        item.product.toString() !== productId ||
        String(item.selectedSize ?? '') !== selectedSize ||
        String(item.selectedColor ?? '') !== selectedColor,
    );
    await cart.save();
    const populated = await populateCart(cart);
    return res.status(200).json({ success: true, cart: populated });
  } catch (error) {
    return next(error);
  }
};

// DELETE /api/cart
export const clearCart = async (req, res, next) => {
  try {
    const cart = await getOrCreateCart(req.user._id);
    cart.items = [];
    await cart.save();
    return res.status(200).json({ success: true, cart });
  } catch (error) {
    return next(error);
  }
};
