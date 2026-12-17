import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import multer from 'multer';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const uploadsRoot = path.resolve(__dirname, '../../uploads');
export const productUploadDir = path.join(uploadsRoot, 'products');

fs.mkdirSync(productUploadDir, { recursive: true });

export const MAX_PRODUCT_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_PRODUCT_IMAGES = 6;

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);
const ALLOWED_EXTENSION = /\.(jpe?g|png|webp)$/i;
const MIME_TO_KIND = {
  'image/jpeg': 'jpeg',
  'image/jpg': 'jpeg',
  'image/png': 'png',
  'image/webp': 'webp',
};

// Sniff the real file signature instead of trusting the client-supplied MIME type.
export const detectImageKind = (buffer) => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpeg';
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'png';
  }
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
};

// Only non-sensitive metadata (MIME type + byte size) is ever logged.
const fileSummary = (file) =>
  `${file.mimetype || 'unknown'}/${file.size ?? file.buffer?.length ?? 0}B`;

const productImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_PRODUCT_IMAGE_BYTES,
    files: MAX_PRODUCT_IMAGES,
  },
  fileFilter(req, file, cb) {
    const name = typeof file.originalname === 'string' ? file.originalname : '';
    if (!ALLOWED_MIME_TYPES.has(file.mimetype) || !ALLOWED_EXTENSION.test(name)) {
      const error = new Error('Only JPEG, JPG, PNG, or WebP images are allowed.');
      error.statusCode = 400;
      return cb(error);
    }
    return cb(null, true);
  },
}).array('images', MAX_PRODUCT_IMAGES);

// Multer middleware (memoryStorage) + magic-byte verification of each buffer.
// Logs the upload stages (request received, files received by Multer, file
// validation) using safe metadata only: never headers, cookies, tokens or
// credentials.
export const uploadProductImages = (req, res, next) => {
  const contentType = String(req.headers['content-type'] || '');
  const isMultipart = contentType.toLowerCase().startsWith('multipart/form-data');
  console.info(
    `[upload] product upload request received: ${req.method} ${req.originalUrl} ` +
      `(multipart=${isMultipart}, content-length=${req.headers['content-length'] || 'unknown'})`,
  );

  productImageUpload(req, res, (error) => {
    if (error) {
      console.error(
        `[upload] Multer rejected the upload: ${error.code || error.name || 'Error'} - ` +
          `${error.message || 'upload error'}`,
      );
      return next(error);
    }

    const files = Array.isArray(req.files) ? req.files : [];
    console.info(
      `[upload] Multer received ${files.length} file(s) in field "images"` +
        (files.length > 0 ? ` (${files.map(fileSummary).join(', ')})` : ''),
    );

    for (const file of files) {
      const actualKind = detectImageKind(file.buffer);
      const declaredKind = MIME_TO_KIND[file.mimetype];
      if (!actualKind || (declaredKind && actualKind !== declaredKind)) {
        console.error(
          `[upload] file validation failed: file content does not match an allowed image ` +
            `type (${file.mimetype || 'unknown'})`,
        );
        const invalid = new Error('Only valid JPEG, JPG, PNG, or WebP images are allowed.');
        invalid.statusCode = 400;
        return next(invalid);
      }
    }
    console.info(`[upload] file validation successful: ${files.length} image(s) verified`);
    return next();
  });
};

// Best-effort cleanup of a legacy locally stored product image
// (/uploads/products/...). New uploads always go to Cloudinary.
export const deleteLocalProductImage = async (url) => {
  if (typeof url !== 'string' || !url.startsWith('/uploads/products/')) return false;
  const safeName = path.basename(url);
  if (!safeName) return false;
  try {
    await fsp.unlink(path.join(productUploadDir, safeName));
    return true;
  } catch {
    return false;
  }
};
