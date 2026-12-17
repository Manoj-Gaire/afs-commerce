import { destroyImage } from '../config/cloudinary.js';
import { deleteLocalProductImage } from '../middleware/uploadMiddleware.js';

const IMAGE_URL_PATTERN = /^(https?:\/\/|\/uploads\/)/i;

const isValidImageUrl = (value) =>
  typeof value === 'string' && IMAGE_URL_PATTERN.test(value.trim());

/** Read a URL from either the canonical object shape or a legacy string. */
export const getImageUrl = (image) => {
  if (typeof image === 'string') return image;
  if (!image || typeof image !== 'object') return '';
  if (typeof image.url === 'string') return image.url;
  if (typeof image.secure_url === 'string') return image.secure_url;
  return '';
};

/** Read a Cloudinary public ID from either shape. */
export const getImagePublicId = (image, fallback = '') => {
  if (typeof image === 'string') return fallback;
  if (!image || typeof image !== 'object') return fallback;
  if (typeof image.public_id === 'string' && image.public_id) return image.public_id;
  if (typeof image.publicId === 'string' && image.publicId) return image.publicId;
  return fallback;
};

const normalizeImage = (image, fallbackPublicId = '') => {
  const url = getImageUrl(image).trim();
  if (!isValidImageUrl(url)) return null;
  return {
    url,
    public_id: getImagePublicId(image, fallbackPublicId).trim(),
  };
};

/**
 * Read a product's images in the canonical shape, whether the stored document
 * uses objects or legacy URL strings. `imagePublicIds` is only a fallback for
 * legacy documents; it is not trusted for canonical object entries.
 */
export const readExistingImages = (product) => {
  const raw = Array.isArray(product?.images) ? product.images : [];
  const legacyIds = Array.isArray(product?.imagePublicIds) ? product.imagePublicIds : [];
  const result = [];
  const seen = new Set();

  raw.forEach((image, index) => {
    const normalized = normalizeImage(image, legacyIds[index] ?? '');
    if (!normalized || seen.has(normalized.url)) return;
    seen.add(normalized.url);
    result.push(normalized);
  });
  return result;
};

// Remove a product image asset: Cloudinary asset by publicId and/or local
// /uploads file by URL. Both cleanups are best effort (never throw).
export const destroyProductImageAsset = async (publicId, url) => {
  const results = [];
  if (publicId) results.push(await destroyImage(publicId));
  if (url) results.push(await deleteLocalProductImage(url));
  return results.every(Boolean);
};

/**
 * Build the next canonical image state for a product.
 *
 * - `baseImages`: URLs the admin wants to keep (strings or canonical objects).
 * - `uploaded`: server upload results [{ url, publicId }] appended at the end.
 * - `primaryImage` / `primaryImageIndex`: optional primary image selection.
 *
 * Returns `{ images: [{ url, public_id }], imagePublicIds, primaryImage,
 * removed, duplicateUploadedPublicIds }`. Client-supplied public IDs are
 * ignored; only IDs from existing documents or server uploads are stored.
 */
export const buildProductImages = ({
  existing = null,
  baseProvided = false,
  baseImages = [],
  uploaded = [],
  primaryImage = undefined,
  primaryImageIndex = undefined,
} = {}) => {
  const oldEntries = readExistingImages(existing);
  const publicIdByUrl = new Map(
    oldEntries.map((image) => [image.url, image.public_id]),
  );

  const images = [];
  const imagePublicIds = [];
  const seenUrls = new Set();
  const seenPublicIds = new Set();
  const duplicateUploadedPublicIds = [];

  const addImage = (image) => {
    const normalized = normalizeImage(
      image,
      getImagePublicId(image, publicIdByUrl.get(getImageUrl(image)) ?? ''),
    );
    if (!normalized || seenUrls.has(normalized.url)) return false;

    const publicId = normalized.public_id;
    if (publicId && seenPublicIds.has(publicId)) return false;

    seenUrls.add(normalized.url);
    if (publicId) seenPublicIds.add(publicId);
    images.push(normalized);
    imagePublicIds.push(publicId);
    return true;
  };

  const baseList = baseProvided
    ? Array.isArray(baseImages)
      ? baseImages
      : []
    : oldEntries;

  for (const image of baseList) addImage(image);

  for (const item of uploaded) {
    const url = getImageUrl(item).trim();
    const publicId = getImagePublicId(item).trim();
    if (!isValidImageUrl(url) || !publicId) {
      const error = new Error(
        'An uploaded image is missing its Cloudinary URL or public ID. Please try again.',
      );
      error.statusCode = 502;
      throw error;
    }
    const added = addImage({ url, public_id: publicId });
    if (!added && publicId) duplicateUploadedPublicIds.push(publicId);
  }

  const finalUrlSet = new Set(images.map((image) => image.url));
  const removed = oldEntries
    .filter((image) => !finalUrlSet.has(image.url))
    .map((image) => ({ url: image.url, publicId: image.public_id }));

  let nextPrimary = '';
  if (typeof primaryImage === 'string' && finalUrlSet.has(primaryImage.trim())) {
    nextPrimary = primaryImage.trim();
  } else if (
    Number.isInteger(primaryImageIndex) &&
    primaryImageIndex >= 0 &&
    primaryImageIndex < images.length
  ) {
    nextPrimary = images[primaryImageIndex].url;
  } else if (
    typeof existing?.primaryImage === 'string' &&
    finalUrlSet.has(existing.primaryImage.trim())
  ) {
    nextPrimary = existing.primaryImage.trim();
  } else {
    nextPrimary = images[0]?.url ?? '';
  }

  return {
    images,
    imagePublicIds,
    primaryImage: nextPrimary,
    removed,
    duplicateUploadedPublicIds,
  };
};

// Best-effort cleanup of old images that were removed from a product.
export const destroyRemovedImages = async (removed = []) => {
  if (!Array.isArray(removed) || removed.length === 0) return;
  await Promise.all(
    removed.map(({ publicId, url }) => destroyProductImageAsset(publicId ?? '', url ?? '')),
  );
};

// Best-effort cleanup of newly uploaded assets (used when a product save fails
// or when an uploaded duplicate was not kept).
export const cleanupUploadedImages = async (uploaded = []) => {
  if (!Array.isArray(uploaded) || uploaded.length === 0) return;
  await Promise.all(
    uploaded.map((item) =>
      destroyProductImageAsset(getImagePublicId(item), getImageUrl(item)),
    ),
  );
};

// Destroy all images of a product (used on product delete). Best effort: a
// Cloudinary failure must not undo or block the database deletion.
export const destroyProductImages = async (product) => {
  if (!product) return;
  const entries = readExistingImages(product);
  await Promise.all(
    entries.map((image) =>
      destroyProductImageAsset(image.public_id, image.url),
    ),
  );
};

// Backwards-compatible helper: sync a product's images to the given URL list,
// preserving public IDs and destroying removed Cloudinary assets.
export const syncProductImages = async (product, nextUrls = []) => {
  const plan = buildProductImages({
    existing: product,
    baseProvided: true,
    baseImages: nextUrls,
  });
  product.images = plan.images;
  product.imagePublicIds = plan.imagePublicIds;
  product.primaryImage = plan.primaryImage;
  await destroyRemovedImages(plan.removed);
};
