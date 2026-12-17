import mongoose from 'mongoose';
import Wishlist from '../models/Wishlist.js';
import Product, { PRODUCT_CATEGORIES } from '../models/Product.js';

const badRequest = (res, message, errors) =>
  res.status(400).json({ success: false, message, ...(errors ? { errors } : {}) });

const getOrCreateWishlist = async (userId) => {
  let wishlist = await Wishlist.findOne({ user: userId });
  if (!wishlist) wishlist = await Wishlist.create({ user: userId, items: [] });
  return wishlist;
};

const populateWishlist = async (wishlist) => {
  if (!wishlist) return { items: [] };
  await wishlist.populate('items');
  const before = wishlist.items.length;
  wishlist.items = wishlist.items.filter((item) => item && PRODUCT_CATEGORIES.includes(item.category));
  if (wishlist.items.length !== before) await wishlist.save();
  return wishlist;
};

// GET /api/wishlist
export const getWishlist = async (req, res, next) => {
  try {
    const wishlist = await getOrCreateWishlist(req.user._id);
    const populated = await populateWishlist(wishlist);
    return res.status(200).json({ success: true, wishlist: populated });
  } catch (error) {
    return next(error);
  }
};

// PUT /api/wishlist — replace the whole wishlist (used by the client sync).
export const syncWishlist = async (req, res, next) => {
  try {
    const rawIds = req.body?.productIds ?? req.body?.items;
    if (!Array.isArray(rawIds)) {
      return badRequest(res, 'Wishlist items must be an array.', [
        { field: 'items', message: 'Wishlist items must be an array.' },
      ]);
    }
    const ids = [];
    for (const raw of rawIds) {
      const id = raw?.productId ?? raw?.id ?? raw?._id ?? raw;
      if (!id || !mongoose.isValidObjectId(String(id))) {
        return badRequest(res, 'One of the wishlist items has an invalid product ID.', [
          { field: 'items', message: 'One of the wishlist items has an invalid product ID.' },
        ]);
      }
      if (!ids.includes(String(id))) ids.push(String(id));
    }

    let items = [];
    if (ids.length > 0) {
      const products = await Product.find({ _id: { $in: ids } }).select('_id category').lean();
      const valid = new Set(
        products
          .filter((p) => PRODUCT_CATEGORIES.includes(p.category))
          .map((p) => p._id.toString()),
      );
      items = ids.filter((id) => valid.has(id));
    }

    const wishlist = await getOrCreateWishlist(req.user._id);
    wishlist.items = items;
    await wishlist.save();
    const populated = await populateWishlist(wishlist);
    return res.status(200).json({ success: true, wishlist: populated });
  } catch (error) {
    return next(error);
  }
};

// POST /api/wishlist/toggle — add if absent, remove if present.
export const toggleWishlistItem = async (req, res, next) => {
  try {
    const productId = req.body?.productId ?? req.body?.id ?? req.body?.product;
    if (!productId || !mongoose.isValidObjectId(String(productId))) {
      return badRequest(res, 'A valid product ID is required.', [
        { field: 'productId', message: 'A valid product ID is required.' },
      ]);
    }
    const wishlist = await getOrCreateWishlist(req.user._id);
    const key = String(productId);
    if (wishlist.items.some((item) => item.toString() === key)) {
      wishlist.items = wishlist.items.filter((item) => item.toString() !== key);
    } else {
      const product = await Product.findById(productId).select('_id category').lean();
      if (!product || !PRODUCT_CATEGORIES.includes(product.category)) {
        return res.status(404).json({ success: false, message: 'Product not found.' });
      }
      wishlist.items.push(product._id);
    }
    await wishlist.save();
    const populated = await populateWishlist(wishlist);
    return res.status(200).json({ success: true, wishlist: populated });
  } catch (error) {
    return next(error);
  }
};

// DELETE /api/wishlist/items/:productId
export const removeWishlistItem = async (req, res, next) => {
  try {
    const { productId } = req.params;
    if (!mongoose.isValidObjectId(productId)) {
      return badRequest(res, 'Invalid product ID.');
    }
    const wishlist = await getOrCreateWishlist(req.user._id);
    wishlist.items = wishlist.items.filter((item) => item.toString() !== productId);
    await wishlist.save();
    const populated = await populateWishlist(wishlist);
    return res.status(200).json({ success: true, wishlist: populated });
  } catch (error) {
    return next(error);
  }
};
