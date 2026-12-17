import mongoose from 'mongoose';
import Product, { PRODUCT_CATEGORIES, SUBCATEGORIES } from '../models/Product.js';
import {
  cleanupUploadedImages,
  destroyProductImages,
  destroyRemovedImages,
  buildProductImages,
} from '../utils/productImages.js';
import { uploadProductFiles } from '../config/cloudinary.js';
import { MAX_PRODUCT_IMAGES } from '../middleware/uploadMiddleware.js';

// Accept both canonical keys ("men") and display labels ("Men's Fashion").
const CATEGORY_ALIASES = {
  men: 'men',
  mens: 'men',
  "men's fashion": 'men',
  'mens fashion': 'men',
  women: 'women',
  womens: 'women',
  "women's fashion": 'women',
  'womens fashion': 'women',
  shoes: 'shoes',
  'shoes & sneakers': 'shoes',
  sneakers: 'shoes',
  bags: 'bags',
  'bags & accessories': 'bags',
  accessories: 'accessories',
  watches: 'watches',
  watch: 'watches',
  electronics: 'electronics',
  beauty: 'beauty',
  'beauty & lifestyle': 'beauty',
  lifestyle: 'beauty',
};

export const normalizeCategory = (value) => {
  if (typeof value !== 'string') return null;
  const key = value.trim().toLowerCase();
  return CATEGORY_ALIASES[key] ?? null;
};

// Extract image URLs from either a JSON array, an array of canonical image
// objects, or the string encoding multipart/form-data produces (a JSON array
// string or a comma-separated list). Public IDs are intentionally ignored:
// they only come from existing documents or server-side Cloudinary uploads.
const parseImageRefs = (value) => {
  if (Array.isArray(value)) {
    return value.map(imageRefUrl).filter(Boolean).map((url) => url.trim());
  }
  if (typeof value === 'string' && value.trim().startsWith('[')) {
    try {
      const parsed = JSON.parse(value.trim());
      if (Array.isArray(parsed)) {
        return parsed.map(imageRefUrl).filter(Boolean).map((url) => url.trim());
      }
    } catch {
      // Fall through to comma-separated URL parsing.
    }
  }
  return parseStringArray(value);
};

// Accepts a real array (JSON requests) or the string encoding multipart/form-data
// produces: a JSON array string or a comma-separated list. Returns null for
// other types so callers can report a validation error.
const parseStringArray = (value) => {
  if (Array.isArray(value)) {
    return value
      .filter((item) => typeof item === 'string')
      .map((item) => item.trim())
      .filter(Boolean);
  }
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed
          .filter((item) => typeof item === 'string')
          .map((item) => item.trim())
          .filter(Boolean);
      }
    } catch {
      // Fall through to comma-separated parsing.
    }
  }
  return trimmed
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
};

// Accepts real booleans (JSON) as well as the "true"/"false" strings that
// multipart/form-data sends.
const parseBoolean = (value) => {
  if (typeof value === 'boolean') return value;
  if (value === 'true') return true;
  if (value === 'false') return false;
  return null;
};

const badRequest = (res, message, errors) =>
  res.status(400).json({ success: false, message, ...(errors ? { errors } : {}) });

const parseNumber = (value) => {
  if (value === undefined || value === null || value === '') return undefined;
  const num = Number(value);
  return Number.isFinite(num) ? num : NaN;
};

const isValidImageRef = (value) =>
  typeof value === 'string' &&
  (value.startsWith('http://') ||
    value.startsWith('https://') ||
    value.startsWith('/uploads/'));

const imageRefUrl = (image) =>
  typeof image === 'string'
    ? image
    : typeof image?.url === 'string'
      ? image.url
      : typeof image?.secure_url === 'string'
        ? image.secure_url
        : '';

// Parse the image URL list supplied in the request body. Both `images` and
// `imageUrls` are accepted (JSON array, JSON-encoded string or comma-separated
// string) so multipart/form-data and JSON clients both work.
const parseImagesInput = (body) => {
  const payload = body ?? {};
  const has = (field) => Object.prototype.hasOwnProperty.call(payload, field);
  const provided = has('images') || has('imageUrls');
  const refs = [];

  for (const field of ['images', 'imageUrls']) {
    if (!has(field)) continue;
    const raw = payload[field];
    if (raw === undefined || raw === null || raw === '') continue;
    const parsed = parseImageRefs(raw);
    if (parsed === null) {
      return { provided, invalid: true, images: [] };
    }
    refs.push(...parsed);
  }

  return { provided, invalid: false, images: [...new Set(refs)] };
};

/**
 * Validate a create/update payload. `partial: true` only validates fields that
 * are present (used for PUT updates). Returns { errors, data } where `data`
 * contains only whitelisted, cleaned fields. Server-managed fields such as
 * imagePublicIds are never accepted from the client.
 */
const validateProductPayload = (body, { partial = false, existing = null } = {}) => {
  const payload = body ?? {};
  const errors = [];
  const data = {};
  const has = (field) => Object.prototype.hasOwnProperty.call(payload, field);

  if (!partial || has('name')) {
    const name = typeof payload.name === 'string' ? payload.name.trim().replace(/\s+/g, ' ') : '';
    if (!name) errors.push({ field: 'name', message: 'Product name is required.' });
    else if (name.length < 2)
      errors.push({ field: 'name', message: 'Product name must be at least 2 characters.' });
    else if (name.length > 120)
      errors.push({ field: 'name', message: 'Product name must be 120 characters or fewer.' });
    else data.name = name;
  }

  if (!partial || has('price')) {
    const price = parseNumber(payload.price);
    if (price === undefined) errors.push({ field: 'price', message: 'Price is required.' });
    else if (Number.isNaN(price) || price < 0)
      errors.push({ field: 'price', message: 'Price must be a valid number of 0 or more.' });
    else data.price = Math.round(price * 100) / 100;
  }

  if (has('compareAtPrice')) {
    if (payload.compareAtPrice === '' || payload.compareAtPrice === null) {
      data.compareAtPrice = null;
    } else {
      const compareAtPrice = parseNumber(payload.compareAtPrice);
      if (Number.isNaN(compareAtPrice) || compareAtPrice < 0) {
        errors.push({
          field: 'compareAtPrice',
          message: 'Compare-at price must be a valid number of 0 or more.',
        });
      } else {
        data.compareAtPrice = Math.round(compareAtPrice * 100) / 100;
      }
    }
  } else if (!partial) {
    data.compareAtPrice = null;
  }

  if (
    typeof data.price === 'number' &&
    typeof data.compareAtPrice === 'number' &&
    data.compareAtPrice !== null &&
    data.compareAtPrice < data.price
  ) {
    errors.push({
      field: 'compareAtPrice',
      message: 'Compare-at price must be greater than or equal to the price.',
    });
  }

  if (!partial || has('description')) {
    const description = typeof payload.description === 'string' ? payload.description.trim() : '';
    if (!description) errors.push({ field: 'description', message: 'Description is required.' });
    else if (description.length > 2000)
      errors.push({
        field: 'description',
        message: 'Description must be 2000 characters or fewer.',
      });
    else data.description = description;
  }

  if (!partial || has('category')) {
    const category = normalizeCategory(payload.category);
    if (!category || !PRODUCT_CATEGORIES.includes(category)) {
      errors.push({ field: 'category', message: 'Please choose a valid category.' });
    } else {
      data.category = category;
    }
  }

  if (!partial || has('stock')) {
    const stock = parseNumber(payload.stock);
    if (stock === undefined) {
      if (!partial) errors.push({ field: 'stock', message: 'Stock is required.' });
    } else if (Number.isNaN(stock) || !Number.isInteger(stock) || stock < 0) {
      errors.push({ field: 'stock', message: 'Stock must be a whole number of 0 or more.' });
    } else {
      data.stock = stock;
    }
  }

  if (has('sku')) {
    const sku = typeof payload.sku === 'string' ? payload.sku.trim().toUpperCase() : '';
    if (sku.length > 60) {
      errors.push({ field: 'sku', message: 'SKU must be 60 characters or fewer.' });
    } else {
      data.sku = sku;
    }
  }

  if (has('badge')) {
    const badge = typeof payload.badge === 'string' ? payload.badge.trim() : '';
    if (!['', 'New', 'Best Seller', 'Sale'].includes(badge)) {
      errors.push({ field: 'badge', message: 'Badge must be New, Best Seller, Sale, or none.' });
    } else {
      data.badge = badge;
    }
  }

  if (has('subcategory')) {
    const subcategory = typeof payload.subcategory === 'string' ? payload.subcategory.trim() : '';
    const effectiveCategory = data.category ?? existing?.category;
    if (subcategory) {
      if (
        !SUBCATEGORIES[effectiveCategory] ||
        !SUBCATEGORIES[effectiveCategory].includes(subcategory)
      ) {
        errors.push({
          field: 'subcategory',
          message: 'Please choose a valid subcategory for this category.',
        });
      } else {
        data.subcategory = subcategory;
      }
    } else {
      data.subcategory = '';
    }
  }

  if (has('brand')) {
    const brand = typeof payload.brand === 'string' ? payload.brand.trim() : '';
    if (brand.length > 80) {
      errors.push({ field: 'brand', message: 'Brand must be 80 characters or fewer.' });
    } else {
      data.brand = brand;
    }
  }

  for (const field of ['sizes', 'colors']) {
    if (!has(field)) continue;
    const parsed = parseStringArray(payload[field]);
    const label = field === 'sizes' ? 'Sizes' : 'Colors';
    if (parsed === null) {
      errors.push({ field, message: `${label} must be a list of strings.` });
      continue;
    }
    const clean = [...new Set(parsed)];
    if (clean.length > 20) {
      errors.push({
        field,
        message: `A product can have at most 20 ${field === 'sizes' ? 'sizes' : 'colors'}.`,
      });
    } else if (clean.some((item) => item.length > 40)) {
      errors.push({ field, message: `Each entry in ${field} must be 40 characters or fewer.` });
    } else {
      data[field] = clean;
    }
  }

  for (const field of ['isActive', 'isFeatured']) {
    if (!has(field)) continue;
    const value = parseBoolean(payload[field]);
    if (value === null) {
      errors.push({ field, message: `${field} must be a boolean.` });
    } else {
      data[field] = value;
    }
  }

  // tags: array of strings, max 20.
  if (has('tags')) {
    const parsed = parseStringArray(payload.tags);
    if (parsed === null) {
      errors.push({ field: 'tags', message: 'Tags must be a list of strings.' });
    } else {
      const clean = [...new Set(parsed)];
      if (clean.length > 20) {
        errors.push({ field: 'tags', message: 'A product can have at most 20 tags.' });
      } else if (clean.some((item) => item.length > 50)) {
        errors.push({ field: 'tags', message: 'Each tag must be 50 characters or fewer.' });
      } else {
        data.tags = clean;
      }
    }
  }

  // Image URLs explicitly kept/added by the client. Uploaded files are appended
  // by the controller after validating this list.
  const imageInput = parseImagesInput(payload);
  if (imageInput.invalid) {
    errors.push({ field: 'images', message: 'Image URLs must be a list of image URLs.' });
  } else if (imageInput.provided) {
    if (imageInput.images.length > MAX_PRODUCT_IMAGES) {
      errors.push({
        field: 'images',
        message: `A product can have at most ${MAX_PRODUCT_IMAGES} images.`,
      });
    } else if (!imageInput.images.every(isValidImageRef)) {
      errors.push({
        field: 'images',
        message: 'Image URLs must start with http://, https:// or /uploads/.',
      });
    } else {
      data.images = imageInput.images;
    }
  }

  if (has('primaryImage')) {
    const primary = typeof payload.primaryImage === 'string' ? payload.primaryImage.trim() : '';
    if (primary) {
      if (!isValidImageRef(primary)) {
        errors.push({
          field: 'primaryImage',
          message: 'Primary image must be a valid image URL (http://, https:// or /uploads/).',
        });
      } else {
        data.primaryImage = primary;
      }
    }
  }

  if (has('primaryImageIndex')) {
    const raw = payload.primaryImageIndex;
    if (raw !== '' && raw !== null && raw !== undefined) {
      const index = Number(raw);
      if (!Number.isInteger(index) || index < 0 || index >= MAX_PRODUCT_IMAGES) {
        errors.push({ field: 'primaryImageIndex', message: 'Primary image selection is invalid.' });
      } else {
        data.primaryImageIndex = index;
      }
    }
  }

  // Never trust client-provided imagePublicIds: public ids are assigned by the
  // server from its own Cloudinary uploads.
  return { errors, data };
};

// Cross-field checks for partial updates (merged with the current document).
const validateMergedFields = (data, existing) => {
  const errors = [];
  const price = typeof data.price === 'number' ? data.price : existing.price;
  const compareAtPrice =
    'compareAtPrice' in data ? data.compareAtPrice : existing.compareAtPrice;

  if (
    compareAtPrice !== null &&
    compareAtPrice !== undefined &&
    compareAtPrice < price
  ) {
    errors.push({
      field: 'compareAtPrice',
      message: 'Compare-at price must be greater than or equal to the price.',
    });
  }

  const category = data.category ?? existing.category;
  const subcategory = 'subcategory' in data ? data.subcategory : existing.subcategory;
  if (subcategory) {
    const allowed = SUBCATEGORIES[category];
    if (allowed && !allowed.includes(subcategory)) {
      errors.push({
        field: 'subcategory',
        message: 'Please choose a valid subcategory for this category.',
      });
    }
  }

  return errors;
};

const checkProductUniqueness = async (data, excludeId = null) => {
  const errors = [];
  const baseFilter = excludeId ? { _id: { $ne: excludeId } } : {};

  if (typeof data.name === 'string' && data.name) {
    const duplicateName = await Product.findOne({ ...baseFilter, name: data.name })
      .select('_id')
      .lean();
    if (duplicateName) {
      errors.push({ field: 'name', message: 'A product with this name already exists.' });
    }
  }

  if (typeof data.sku === 'string' && data.sku) {
    const duplicateSku = await Product.findOne({ ...baseFilter, sku: data.sku })
      .select('_id')
      .lean();
    if (duplicateSku) {
      errors.push({ field: 'sku', message: 'A product with this SKU already exists.' });
    }
  }

  return errors;
};

const respondWithMongoError = (error, res) => {
  if (error?.name === 'ValidationError') {
    const details = Object.values(error.errors ?? {}).map((detail) => ({
      field: detail.path,
      message: detail.message,
    }));
    badRequest(res, details[0]?.message || 'Please check the submitted details.', details);
    return true;
  }

  if (error?.code === 11000) {
    const field = Object.keys(error.keyPattern ?? error.keyValue ?? {})[0] || 'name';
    const label = field === 'sku' ? 'SKU' : field === 'name' ? 'name' : field;
    res.status(409).json({
      success: false,
      message: `A product with this ${label} already exists.`,
      errors: [{ field, message: `A product with this ${label} already exists.` }],
    });
    return true;
  }

  return false;
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Build a case-insensitive RegExp from a user-supplied search term,
// safely escaping regex metacharacters.
const searchRegex = (term) => {
  const trimmed = String(term).trim().slice(0, 120);
  if (!trimmed) return null;
  return new RegExp(escapeRegex(trimmed), 'i');
};

const SORTS = {
  newest: { createdAt: -1 },
  'price-asc': { price: 1 },
  'price-desc': { price: -1 },
  rating: { rating: -1, ratingCount: -1 },
  'best-sellers': { soldCount: -1, rating: -1 },
  'most-popular': { rating: -1, ratingCount: -1, soldCount: -1 },
  featured: { isFeatured: -1, rating: -1, soldCount: -1 },
};

// GET /api/products
export const getProducts = async (req, res, next) => {
  try {
    // Only schema-valid documents belong in the catalog. The shared Atlas
    // database contains a few pre-existing incomplete test documents
    // (no category/stock/images) from earlier experiments; they stay in the
    // database untouched but must never render in the storefront.
    // Inactive products are hidden from public (customer) queries; only an
    // authenticated admin may request them with includeInactive=1.
    const wantsInactive =
      req.query.includeInactive === '1' || req.query.includeInactive === 'true';
    const includeInactive = wantsInactive && req.user?.role === 'admin';

    const filter = { category: { $in: PRODUCT_CATEGORIES } };
    if (!includeInactive) filter.isActive = { $ne: false };

    const category = req.query.category ? normalizeCategory(String(req.query.category)) : null;
    if (req.query.category) {
      if (!category) return badRequest(res, 'Please choose a valid category.');
      filter.category = category;
    }

    // Search matches name, description, brand, tags, SKU, category and subcategory.
    const search = (req.query.q ?? req.query.search ?? '').toString().trim();
    if (search) {
      const re = searchRegex(search);
      filter.$or = [
        { name: re },
        { description: re },
        { brand: re },
        { tags: re },
        { sku: re },
        { category: re },
        { subcategory: re },
      ];
    }

    // Subcategory filter (exact match on the stored subcategory).
    if (req.query.subcategory !== undefined) {
      const subcategory = String(req.query.subcategory).trim();
      if (!subcategory || subcategory.length > 60) {
        return badRequest(res, 'Please choose a valid subcategory.');
      }
      filter.subcategory = subcategory;
    }

    // Brand filter (case-insensitive contains).
    if (req.query.brand !== undefined) {
      const brand = String(req.query.brand).trim();
      if (!brand || brand.length > 80) {
        return badRequest(res, 'Please enter a valid brand.');
      }
      filter.brand = { $regex: escapeRegex(brand), $options: 'i' };
    }

    // Color / size filters (exact match against any array element).
    for (const field of ['color', 'size']) {
      if (req.query[field] !== undefined) {
        const value = String(req.query[field]).trim();
        if (!value) return badRequest(res, `Please choose a valid ${field}.`);
        filter[field === 'color' ? 'colors' : 'sizes'] = value;
      }
    }

    // Stock availability: inStock=true -> stock > 0; inStock=false -> stock = 0.
    if (req.query.inStock !== undefined) {
      const flag = String(req.query.inStock).toLowerCase();
      if (flag === 'true') filter.stock = { $gt: 0 };
      else if (flag === 'false') filter.stock = 0;
      else return badRequest(res, 'inStock must be "true" or "false".');
    }

    const minPrice = parseNumber(req.query.minPrice);
    const maxPrice = parseNumber(req.query.maxPrice);
    if (minPrice !== undefined && Number.isNaN(minPrice)) {
      return badRequest(res, 'Minimum price must be a valid number.');
    }
    if (maxPrice !== undefined && Number.isNaN(maxPrice)) {
      return badRequest(res, 'Maximum price must be a valid number.');
    }
    if (minPrice !== undefined || maxPrice !== undefined) {
      filter.price = {};
      if (minPrice !== undefined) filter.price.$gte = minPrice;
      if (maxPrice !== undefined) filter.price.$lte = maxPrice;
    }

    if (req.query.sale === '1' || req.query.sale === 'true') {
      filter.compareAtPrice = { $gt: 0, $ne: null };
      filter.$expr = { $gt: ['$compareAtPrice', '$price'] };
    }

    const sortKey = String(req.query.sort ?? 'newest').toLowerCase();
    const sort = SORTS[sortKey] ?? SORTS.newest;

    let limit = 100;
    if (req.query.limit !== undefined) {
      const limitRaw = parseNumber(req.query.limit);
      if (Number.isNaN(limitRaw) || limitRaw <= 0) {
        return badRequest(res, 'Limit must be a positive number.');
      }
      limit = Math.min(Math.trunc(limitRaw), 100);
    }
    let skip = 0;
    if (req.query.skip !== undefined) {
      const skipRaw = parseNumber(req.query.skip);
      if (Number.isNaN(skipRaw) || skipRaw < 0 || !Number.isInteger(skipRaw)) {
        return badRequest(res, 'Skip must be a non-negative integer.');
      }
      skip = skipRaw;
    }

    const total = await Product.countDocuments(filter);
    const products = await Product.find(filter).sort(sort).skip(skip).limit(limit).lean();

    return res.status(200).json({
      success: true,
      count: products.length,
      total,
      skip,
      limit,
      products,
    });
  } catch (error) {
    return next(error);
  }
};

// GET /api/products/search/suggestions?q=...&limit=...
// Returns distinct searchable terms (product names, brands, tags,
// subcategories, categories) that contain the query.
export const getProductSuggestions = async (req, res, next) => {
  try {
    const q = String(req.query.q ?? '').trim().slice(0, 60);
    if (!q) return res.status(200).json({ success: true, suggestions: [] });
    const limitRaw = parseNumber(req.query.limit);
    const limit = Number.isInteger(limitRaw) && limitRaw > 0 ? Math.min(limitRaw, 20) : 10;
    const re = searchRegex(q);

    // Pull a bounded set of products and collect matching terms.
    const products = await Product.find(
      {
        $or: [
          { name: re },
          { description: re },
          { brand: re },
          { tags: re },
          { sku: re },
          { category: re },
          { subcategory: re },
        ],
      },
      'name brand tags sku subcategory category',
    )
      .limit(500)
      .lean();

    const terms = new Set();
    for (const product of products) {
      for (const value of [
        product.name,
        product.brand,
        product.sku,
        ...(product.tags ?? []),
        product.subcategory,
        product.category,
      ]) {
        if (typeof value === 'string' && value.toLowerCase().includes(q.toLowerCase())) {
          terms.add(value.trim());
        }
      }
    }
    return res.status(200).json({
      success: true,
      suggestions: [...terms].slice(0, limit),
    });
  } catch (error) {
    return next(error);
  }
};

// GET /api/products/meta — distinct filter options (categories,
// subcategories, brands, colors, sizes) for the filter UI.
export const getProductMeta = async (req, res, next) => {
  try {
    const docs = await Product.find({}, 'category subcategory brand colors sizes')
      .limit(500)
      .lean();
    const categories = [...new Set(docs.map((d) => d.category).filter(Boolean))];
    const subcategories = [...new Set(docs.map((d) => d.subcategory).filter(Boolean))];
    const brands = [...new Set(docs.map((d) => d.brand).filter(Boolean))];
    const colors = [...new Set(docs.flatMap((d) => d.colors ?? []).filter(Boolean))];
    const sizes = [...new Set(docs.flatMap((d) => d.sizes ?? []).filter(Boolean))];
    return res
      .status(200)
      .json({ success: true, meta: { categories, subcategories, brands, colors, sizes } });
  } catch (error) {
    return next(error);
  }
};

// GET /api/products/:id
export const getProductById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid product ID.' });
    }
    const product = await Product.findById(id).lean();
    if (!product || !PRODUCT_CATEGORIES.includes(product.category) || product.isActive === false) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }
    return res.status(200).json({ success: true, product });
  } catch (error) {
    return next(error);
  }
};

// POST /api/products (admin)
export const createProduct = async (req, res, next) => {
  let uploaded = [];
  let uploadsCleaned = false;
  const cleanupUploads = async () => {
    if (uploadsCleaned || uploaded.length === 0) return;
    uploadsCleaned = true;
    const pending = uploaded;
    uploaded = [];
    await cleanupUploadedImages(pending).catch(() => {});
    console.info(
      `[products] cleanup attempted for ${pending.length} uploaded image(s) after failed save`,
    );
  };

  try {
    const payload = { ...(req.body ?? {}) };
    const files = Array.isArray(req.files) ? req.files : [];

    const { errors, data } = validateProductPayload(payload);
    if (errors.length > 0) return badRequest(res, errors[0].message, errors);

    const uniqueErrors = await checkProductUniqueness(data);
    if (uniqueErrors.length > 0) {
      return res.status(409).json({
        success: false,
        message: uniqueErrors[0].message,
        errors: uniqueErrors,
      });
    }

    const baseImages = Array.isArray(data.images) ? data.images : [];
    if (baseImages.length + files.length > MAX_PRODUCT_IMAGES) {
      return badRequest(
        res,
        `A product can have at most ${MAX_PRODUCT_IMAGES} images.`,
        [
          {
            field: 'images',
            message: `A product can have at most ${MAX_PRODUCT_IMAGES} images.`,
          },
        ],
      );
    }
    if (
      data.primaryImage &&
      !baseImages.map(imageRefUrl).includes(data.primaryImage)
    ) {
      return badRequest(res, 'Primary image must be one of the product images.', [
        { field: 'primaryImage', message: 'Primary image must be one of the product images.' },
      ]);
    }

    uploaded = await uploadProductFiles(files);
    const plan = buildProductImages({
      baseProvided: true,
      baseImages,
      uploaded,
      primaryImage: data.primaryImage,
      primaryImageIndex: data.primaryImageIndex,
    });

    if (plan.duplicateUploadedPublicIds.length > 0) {
      await cleanupUploadedImages(
        plan.duplicateUploadedPublicIds.map((publicId) => ({ publicId })),
      );
    }

    const productData = { ...data };
    delete productData.primaryImageIndex;
    delete productData.primaryImage;
    productData.images = plan.images;
    productData.imagePublicIds = plan.imagePublicIds;
    productData.primaryImage = plan.primaryImage;
    if (productData.badge === undefined) productData.badge = '';

    console.info(
      `[products] MongoDB save started: creating product ` +
        `(${plan.images.length} image(s), ${plan.imagePublicIds.filter(Boolean).length} Cloudinary public id(s))`,
    );
    let product;
    try {
      product = await Product.create(productData);
    } catch (dbError) {
      console.error(
        `[products] MongoDB save failed: creating product - ${dbError?.name || 'Error'}` +
          `${dbError?.code ? ` (code ${dbError.code})` : ''}`,
      );
      if (respondWithMongoError(dbError, res)) {
        await cleanupUploads();
        return;
      }
      throw dbError;
    }

    console.info(
      `[products] MongoDB save successful: created product ${product._id} with ` +
        `${product.images.length} image(s) and ${product.imagePublicIds.filter(Boolean).length} public id(s)`,
    );

    // The product now owns the uploaded images; do not clean them up if the
    // response write itself fails.
    uploaded = [];
    return res.status(201).json({
      success: true,
      message: 'Product created successfully.',
      product: product.toObject(),
    });
  } catch (error) {
    await cleanupUploads();
    return next(error);
  }
};

// PUT /api/products/:id (admin)
export const updateProduct = async (req, res, next) => {
  let uploaded = [];
  let uploadsCleaned = false;
  const cleanupUploads = async () => {
    if (uploadsCleaned || uploaded.length === 0) return;
    uploadsCleaned = true;
    const pending = uploaded;
    uploaded = [];
    await cleanupUploadedImages(pending).catch(() => {});
    console.info(
      `[products] cleanup attempted for ${pending.length} uploaded image(s) after failed save`,
    );
  };

  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid product ID.' });
    }
    const existing = await Product.findById(id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    const payload = { ...(req.body ?? {}) };
    const files = Array.isArray(req.files) ? req.files : [];

    const { errors, data } = validateProductPayload(payload, { partial: true, existing });
    if (errors.length > 0) return badRequest(res, errors[0].message, errors);

    const mergedErrors = validateMergedFields(data, existing);
    if (mergedErrors.length > 0) return badRequest(res, mergedErrors[0].message, mergedErrors);

    const uniquenessErrors = await checkProductUniqueness(data, existing._id);
    if (uniquenessErrors.length > 0) {
      return res.status(409).json({
        success: false,
        message: uniquenessErrors[0].message,
        errors: uniquenessErrors,
      });
    }

    // If the request explicitly sends an image list, it replaces the kept
    // existing/URL images (an empty list clears images). Newly uploaded files
    // are always appended afterwards.
    const baseProvided = Object.prototype.hasOwnProperty.call(data, 'images');
    const baseImages = baseProvided
      ? data.images
      : Array.isArray(existing.images)
        ? existing.images
        : [];

    if (baseImages.length + files.length > MAX_PRODUCT_IMAGES) {
      return badRequest(
        res,
        `A product can have at most ${MAX_PRODUCT_IMAGES} images.`,
        [
          {
            field: 'images',
            message: `A product can have at most ${MAX_PRODUCT_IMAGES} images.`,
          },
        ],
      );
    }
    if (
      data.primaryImage &&
      !baseImages.map(imageRefUrl).includes(data.primaryImage)
    ) {
      return badRequest(res, 'Primary image must be one of the product images.', [
        { field: 'primaryImage', message: 'Primary image must be one of the product images.' },
      ]);
    }

    uploaded = await uploadProductFiles(files);
    const plan = buildProductImages({
      existing,
      baseProvided,
      baseImages,
      uploaded,
      primaryImage: data.primaryImage,
      primaryImageIndex: data.primaryImageIndex,
    });

    const updates = { ...data };
    delete updates.images;
    delete updates.primaryImage;
    delete updates.primaryImageIndex;

    Object.assign(existing, updates);
    existing.images = plan.images;
    existing.imagePublicIds = plan.imagePublicIds;
    existing.primaryImage = plan.primaryImage;

    console.info(
      `[products] MongoDB save started: updating product ${existing._id} ` +
        `(${plan.images.length} image(s), ${uploaded.length} new upload(s))`,
    );
    try {
      await existing.save();
    } catch (dbError) {
      console.error(
        `[products] MongoDB save failed: updating product ${id} - ${dbError?.name || 'Error'}` +
          `${dbError?.code ? ` (code ${dbError.code})` : ''}`,
      );
      if (respondWithMongoError(dbError, res)) {
        await cleanupUploads();
        return;
      }
      throw dbError;
    }

    console.info(
      `[products] MongoDB save successful: updated product ${existing._id} with ` +
        `${existing.images.length} image(s) and ${existing.imagePublicIds.filter(Boolean).length} public id(s)`,
    );

    // The document is saved; newly uploaded assets now belong to it.
    uploaded = [];

    if (plan.duplicateUploadedPublicIds.length > 0) {
      await cleanupUploadedImages(
        plan.duplicateUploadedPublicIds.map((publicId) => ({ publicId })),
      );
    }

    // Remove assets of images that were dropped. Failures are logged inside
    // destroyImage and never undo the saved product changes.
    await destroyRemovedImages(plan.removed);

    return res.status(200).json({
      success: true,
      message: 'Product updated successfully.',
      product: existing.toObject(),
    });
  } catch (error) {
    await cleanupUploads();
    return next(error);
  }
};

// DELETE /api/products/:id (admin)
export const deleteProduct = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid product ID.' });
    }
    const product = await Product.findByIdAndDelete(id);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    // Image cleanup is best effort: a Cloudinary failure must not fail the
    // deletion or resurrect the product document.
    try {
      await destroyProductImages(product);
    } catch (cleanupError) {
      console.error(
        `[products] image cleanup failed for deleted product ${id}: ${cleanupError?.name || 'Error'}`,
      );
    }

    return res.status(200).json({ success: true, message: 'Product deleted successfully.' });
  } catch (error) {
    return next(error);
  }
};

// PATCH /api/products/:id/stock — admin: set a product's stock.
export const updateProductStock = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid product ID.' });
    }
    const stock = Number(req.body?.stock);
    if (!Number.isInteger(stock) || stock < 0) {
      return res.status(400).json({
        success: false,
        message: 'Stock must be a whole number of 0 or more.',
      });
    }
    const product = await Product.findByIdAndUpdate(
      id,
      { stock },
      { new: true, runValidators: true },
    );
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }
    return res.status(200).json({
      success: true,
      message: 'Stock updated successfully.',
      product: product.toObject(),
    });
  } catch (error) {
    return next(error);
  }
};

// PATCH /api/products/:id/toggle-active — admin: activate or deactivate.
export const toggleProductActive = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid product ID.' });
    }
    const product = await Product.findById(id);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }
    product.isActive = product.isActive === false;
    await product.save();
    return res.status(200).json({
      success: true,
      message: product.isActive ? 'Product activated.' : 'Product deactivated.',
      product: product.toObject(),
    });
  } catch (error) {
    return next(error);
  }
};
