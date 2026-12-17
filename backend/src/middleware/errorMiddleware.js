import { env } from '../config/env.js';

export const notFound = (req, res, next) => {
  res.status(404);
  next(new Error(`Not Found - ${req.originalUrl}`));
};

export const errorHandler = (err, req, res, next) => {
  if (err?.name === 'MulterError') {
    let statusCode = 400;
    let message = 'The uploaded images could not be processed. Please try again.';

    if (err.code === 'LIMIT_FILE_SIZE') {
      statusCode = 413;
      message = 'An uploaded image is too large. Maximum size is 5 MB per image.';
    } else if (err.code === 'LIMIT_FILE_COUNT') {
      message = 'You can upload at most 6 product images at a time.';
    } else if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      message =
        'Too many images or an unexpected upload field. Upload up to 6 images using the "images" field.';
    }

    return res.status(statusCode).json({ success: false, message });
  }

  if (err?.code === 11000) {
    const field = Object.keys(err.keyPattern ?? err.keyValue ?? {})[0] || '';
    const label = field === 'sku' ? 'SKU' : field === 'name' ? 'name' : 'details';
    return res.status(409).json({
      success: false,
      message: `A record with the same ${label} already exists.`,
      ...(field ? { errors: [{ field, message: `This ${label} is already in use.` }] } : {}),
    });
  }

  const statusCode =
    err.statusCode ||
    err.status ||
    (res.statusCode && res.statusCode !== 200 ? res.statusCode : 500);

  const payload = {
    success: false,
    message: err.message || 'Server Error',
  };

  if (Array.isArray(err.details)) {
    payload.errors = err.details;
  }

  if (!env.isProduction && statusCode >= 500) {
    payload.stack = err.stack;
  }

  res.status(statusCode).json(payload);
};
