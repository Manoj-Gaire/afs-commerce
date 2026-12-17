import mongoose from 'mongoose';
import Product, { PRODUCT_CATEGORIES } from '../models/Product.js';
import { uploadProductFiles } from '../config/cloudinary.js';
import { MAX_PRODUCT_IMAGES } from '../middleware/uploadMiddleware.js';
import {
  buildProductImages,
  cleanupUploadedImages,
  destroyRemovedImages,
  readExistingImages,
} from '../utils/productImages.js';

const badRequest = (res, message, errors) =>
  res.status(400).json({ success: false, message, ...(errors ? { errors } : {}) });

const notFound = (res) =>
  res.status(404).json({ success: false, message: 'Product not found.' });

const isValidProduct = (product) =>
  Boolean(product) && PRODUCT_CATEGORIES.includes(product.category);

// Find the index of an image by Cloudinary public id or by URL.
const findImageIndex = (product, identifier) => {
  if (typeof identifier !== 'string' || !identifier) return -1;
  const images = readExistingImages(product);
  const urlIndex = images.findIndex((image) => image.url === identifier);
  if (urlIndex >= 0) return urlIndex;
  return images.findIndex((image) => image.public_id === identifier);
};

const applyPlanToProduct = (product, plan) => {
  product.images = plan.images;
  product.imagePublicIds = plan.imagePublicIds;
  product.primaryImage = plan.primaryImage;
};

const publicIdCount = (product) =>
  readExistingImages(product).filter((image) => image.public_id).length;

// POST /api/products/:id/images — admin: upload one or more image files to
// Cloudinary and append them to the product (up to 6 images total).
export const addProductImages = async (req, res, next) => {
  let uploaded = [];
  let saved = false;
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return badRequest(res, 'Invalid product ID.');
    }
    const product = await Product.findById(id);
    if (!isValidProduct(product)) return notFound(res);

    const files = Array.isArray(req.files) ? req.files : [];
    if (files.length === 0) {
      return badRequest(res, 'No image files were uploaded.');
    }

    const existingImages = readExistingImages(product);
    if (existingImages.length + files.length > MAX_PRODUCT_IMAGES) {
      const remaining = Math.max(0, MAX_PRODUCT_IMAGES - existingImages.length);
      return badRequest(
        res,
        remaining === 0
          ? `This product already has ${MAX_PRODUCT_IMAGES} images. Remove one before adding more.`
          : `This product can only accept ${remaining} more image${remaining === 1 ? '' : 's'} (maximum ${MAX_PRODUCT_IMAGES}).`,
        [
          {
            field: 'images',
            message: `A product can have at most ${MAX_PRODUCT_IMAGES} images.`,
          },
        ],
      );
    }

    uploaded = await uploadProductFiles(files);
    const plan = buildProductImages({
      existing: product,
      baseProvided: false,
      uploaded,
    });

    applyPlanToProduct(product, plan);
    console.info(
      `[products] MongoDB save started: appending ${uploaded.length} image(s) to product ${product._id} ` +
        `(${plan.images.length} total image(s))`,
    );
    try {
      await product.save();
    } catch (dbError) {
      console.error(
        `[products] MongoDB save failed: appending images to product ${product._id} - ` +
          `${dbError?.name || 'Error'}${dbError?.code ? ` (code ${dbError.code})` : ''}`,
      );
      throw dbError;
    }
    saved = true;
    console.info(
      `[products] MongoDB save successful: product ${product._id} now has ` +
        `${product.images.length} image(s) and ${publicIdCount(product)} public id(s)`,
    );

    if (plan.duplicateUploadedPublicIds.length > 0) {
      await cleanupUploadedImages(
        plan.duplicateUploadedPublicIds.map((publicId) => ({ publicId })),
      );
    }

    return res.status(200).json({
      success: true,
      message: 'Images added successfully.',
      product: product.toObject(),
    });
  } catch (error) {
    if (!saved && uploaded.length > 0) {
      await cleanupUploadedImages(uploaded).catch(() => {});
    }
    return next(error);
  }
};

// PUT /api/products/:id/images — admin: remove images by URL or public id.
// Body: { imageIds: [...], imageUrls: [...] } (each entry may be a URL or a
// Cloudinary public id). Image cleanup is best effort and never blocks saving.
export const removeProductImages = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return badRequest(res, 'Invalid product ID.');
    }
    const product = await Product.findById(id);
    if (!isValidProduct(product)) return notFound(res);

    const rawRemove = req.body?.imageIds ?? req.body?.imageUrls ?? [];
    if (!Array.isArray(rawRemove) || rawRemove.some((item) => typeof item !== 'string')) {
      return badRequest(res, 'Image identifiers must be a list of image URLs or public IDs.');
    }
    const removeKeys = new Set(rawRemove.filter(Boolean));
    if (removeKeys.size === 0) {
      return badRequest(res, 'Select at least one image to remove.');
    }

    const images = readExistingImages(product);
    const keptUrls = images
      .filter((image) => !(removeKeys.has(image.url) || removeKeys.has(image.public_id)))
      .map((image) => image.url);
    const matched = keptUrls.length !== images.length;
    if (!matched) {
      return res.status(404).json({
        success: false,
        message: 'No matching images were found on this product.',
      });
    }

    const plan = buildProductImages({
      existing: product,
      baseProvided: true,
      baseImages: keptUrls,
    });

    applyPlanToProduct(product, plan);
    await product.save();
    await destroyRemovedImages(plan.removed);

    return res.status(200).json({
      success: true,
      message: 'Images removed successfully.',
      product: product.toObject(),
    });
  } catch (error) {
    return next(error);
  }
};

// DELETE /api/products/:id/images/:imageId — admin: remove a single image
// (imageId is the Cloudinary public id or the image URL).
export const removeProductImage = async (req, res, next) => {
  try {
    const { id, imageId } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return badRequest(res, 'Invalid product ID.');
    }
    const product = await Product.findById(id);
    if (!isValidProduct(product)) return notFound(res);

    const index = findImageIndex(product, imageId);
    if (index < 0) {
      return res.status(404).json({ success: false, message: 'Image not found on this product.' });
    }

    const images = readExistingImages(product);
    const removed = images[index];
    const plan = buildProductImages({
      existing: product,
      baseProvided: true,
      baseImages: images.filter((_, i) => i !== index).map((image) => image.url),
    });

    applyPlanToProduct(product, plan);
    await product.save();
    await destroyRemovedImages([{ url: removed.url, publicId: removed.public_id }]);

    return res.status(200).json({
      success: true,
      message: 'Image removed successfully.',
      product: product.toObject(),
    });
  } catch (error) {
    return next(error);
  }
};

// PATCH /api/products/:id/images/:imageId/primary — admin: set an existing
// image as the primary one (imageId is the public id or URL).
export const setProductPrimaryImage = async (req, res, next) => {
  try {
    const { id, imageId } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return badRequest(res, 'Invalid product ID.');
    }
    const product = await Product.findById(id);
    if (!isValidProduct(product)) return notFound(res);

    const index = findImageIndex(product, imageId);
    if (index < 0) {
      return res.status(404).json({ success: false, message: 'Image not found on this product.' });
    }

    product.primaryImage = readExistingImages(product)[index].url;
    await product.save();

    return res.status(200).json({
      success: true,
      message: 'Primary image updated.',
      product: product.toObject(),
    });
  } catch (error) {
    return next(error);
  }
};
