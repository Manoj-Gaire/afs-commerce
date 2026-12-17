import { v2 as cloudinary } from 'cloudinary';
import { env } from './env.js';

const CREDENTIAL_VARS = [
  ['CLOUDINARY_CLOUD_NAME', 'cloudName'],
  ['CLOUDINARY_API_KEY', 'apiKey'],
  ['CLOUDINARY_API_SECRET', 'apiSecret'],
];

// Placeholder values copied from .env.example (e.g. "**********" or
// "your-api-secret") are treated as missing configuration so uploads fail with
// a clear, actionable error instead of Cloudinary's "Invalid Signature".
const isPlaceholderValue = (value) =>
  typeof value === 'string' &&
  (/^\*+$/.test(value.trim()) ||
    /^(replace-with|your-|changeme|placeholder)/i.test(value.trim()));

const getConfigState = () => {
  const missing = [];
  const placeholders = [];

  for (const [envName, key] of CREDENTIAL_VARS) {
    const value = env.cloudinary[key] ?? '';
    if (!value) missing.push(envName);
    else if (isPlaceholderValue(value)) placeholders.push(envName);
  }

  return {
    configured: missing.length === 0 && placeholders.length === 0,
    missing,
    placeholders,
    anyCredential: CREDENTIAL_VARS.some(([, key]) => Boolean(env.cloudinary[key])),
  };
};

const describeConfigProblem = (state) => {
  const parts = [];
  if (state.missing.length > 0) parts.push(`${state.missing.join(', ')} not set`);
  if (state.placeholders.length > 0) {
    parts.push(`${state.placeholders.join(', ')} still contains a placeholder value`);
  }
  return parts.join('; ') || 'credentials are incomplete';
};

export const isCloudinaryConfigured = () => getConfigState().configured;

export const hasAnyCloudinaryCredential = () => getConfigState().anyCredential;

const configureCloudinary = () => {
  if (!isCloudinaryConfigured()) return false;
  cloudinary.config({
    cloud_name: env.cloudinary.cloudName,
    api_key: env.cloudinary.apiKey,
    api_secret: env.cloudinary.apiSecret,
    secure: true,
  });
  return true;
};

configureCloudinary();

// Log a safe startup warning (variable names only, never values) so a
// placeholder/missing Cloudinary secret is visible before the first upload.
const startupState = getConfigState();
if (!startupState.configured) {
  console.warn(
    `[cloudinary] Product image uploads are not configured: ${describeConfigProblem(startupState)}. ` +
      'Paste the real cloud name, API key and API secret from the same Cloudinary account into ' +
      'backend/.env and restart the backend. Image uploads will be rejected with HTTP 503 until then.',
  );
}

export const requireCloudinary = () => {
  const state = getConfigState();
  if (state.configured) {
    configureCloudinary();
    return;
  }

  const error = new Error(
    `Cloudinary image uploads are not configured correctly in backend/.env: ` +
      `${describeConfigProblem(state)}. Paste the real Cloudinary cloud name, API key and API ` +
      'secret (all three from the same Cloudinary account) into backend/.env, then restart the backend.',
  );
  error.statusCode = 503;
  error.code = 'CLOUDINARY_NOT_CONFIGURED';
  throw error;
};

// Translate Cloudinary errors into safe, actionable API errors without ever
// exposing request signatures, secrets, or raw credential details.
const toUploadError = (error) => {
  const httpCode = Number(error?.http_code || error?.statusCode);
  const rawMessage = typeof error?.message === 'string' ? error.message : '';
  const credentialProblem =
    httpCode === 401 ||
    httpCode === 403 ||
    /invalid signature|api_secret|invalid credentials|unknown api key|cloud_name/i.test(rawMessage);

  if (credentialProblem) {
    console.error(
      `[cloudinary] upload rejected (HTTP ${httpCode || 'n/a'}). ` +
        'Check CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET in backend/.env.',
    );
    const errorOut = new Error(
      'Cloudinary rejected the configured credentials. Check CLOUDINARY_CLOUD_NAME, ' +
        'CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET in backend/.env (all three must be ' +
        'real values from the same Cloudinary account).',
    );
    errorOut.statusCode = 503;
    errorOut.cause = error;
    return errorOut;
  }

  console.error(`[cloudinary] upload failed (HTTP ${httpCode || 'n/a'}: ${error?.name || 'Error'}).`);
  const errorOut = new Error('Cloudinary image upload failed. Please try again.');
  errorOut.statusCode = 502;
  errorOut.cause = error;
  return errorOut;
};

// Upload one multer memoryStorage file buffer to Cloudinary.
export const uploadProductImageBuffer = (file) => {
  requireCloudinary();
  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (fn, value) => {
      if (settled) return;
      settled = true;
      fn(value);
    };

    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'products',
        resource_type: 'image',
      },
      (error, result) => {
        if (error) return finish(reject, toUploadError(error));
        if (!result?.secure_url || !result?.public_id) {
          console.error('[cloudinary] upload failed: response is missing secure_url or public_id.');
          const errorOut = new Error('Cloudinary image upload failed. Please try again.');
          errorOut.statusCode = 502;
          return finish(reject, errorOut);
        }
        console.info(
          `[cloudinary] upload successful: public_id=${result.public_id} secure_url=${result.secure_url}`,
        );
        return finish(resolve, { url: result.secure_url, publicId: result.public_id });
      },
    );

    stream.on('error', (error) => finish(reject, toUploadError(error)));
    stream.end(file.buffer);
  });
};

// Upload an array of multer memoryStorage files -> [{ url, publicId }].
// If a later file fails, the already-uploaded assets from this batch are
// destroyed best-effort so no orphaned Cloudinary assets are left behind.
export const uploadProductImageFiles = async (files = []) => {
  const uploaded = [];
  if (!Array.isArray(files) || files.length === 0) return uploaded;

  console.info(`[cloudinary] upload started: ${files.length} image(s) -> folder "products"`);
  try {
    for (const [index, file] of files.entries()) {
      if (!file?.buffer) {
        const error = new Error('The uploaded image could not be processed.');
        error.statusCode = 400;
        throw error;
      }
      console.info(
        `[cloudinary] uploading image ${index + 1}/${files.length} ` +
          `(${file.mimetype || 'unknown'}, ${file.buffer.length} bytes)`,
      );
      uploaded.push(await uploadProductImageBuffer(file));
    }
    return uploaded;
  } catch (error) {
    console.error(
      `[cloudinary] upload failed after ${uploaded.length}/${files.length} image(s): ` +
        `${error?.message || 'Unknown error'}`,
    );
    if (uploaded.length > 0) {
      console.info(`[cloudinary] cleaning up ${uploaded.length} already-uploaded asset(s)`);
      await Promise.all(
        uploaded
          .map((item) => item?.publicId)
          .filter(Boolean)
          .map((publicId) => destroyImage(publicId)),
      );
    }
    throw error;
  }
};

// Upload product image files to Cloudinary. Valid Cloudinary credentials are
// required: missing/placeholder credentials reject the upload with HTTP 503 so
// no product is ever saved with broken or non-Cloudinary image references.
export const uploadProductFiles = async (files = []) => {
  if (!files || files.length === 0) return [];
  requireCloudinary();
  return uploadProductImageFiles(files);
};

// Delete a Cloudinary asset by public id (best effort: never throws, so a
// cleanup failure cannot corrupt or block product create/update/delete).
export const destroyImage = async (publicId) => {
  if (!publicId || !isCloudinaryConfigured()) return false;
  try {
    const result = await cloudinary.uploader.destroy(publicId, {
      resource_type: 'image',
      invalidate: true,
    });
    const ok = result?.result === 'ok' || result?.result === 'not found';
    console.info(
      `[cloudinary] cleanup ${ok ? 'completed' : 'incomplete'}: public_id=${publicId} ` +
        `result=${result?.result ?? 'unknown'}`,
    );
    return ok;
  } catch (error) {
    console.error(
      `[cloudinary] failed to delete asset ${publicId} (HTTP ${error?.http_code || 'n/a'}: ${error?.name || 'Error'}).`,
    );
    return false;
  }
};
