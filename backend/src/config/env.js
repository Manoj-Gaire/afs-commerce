
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load backend/.env
dotenv.config({
  path: path.resolve(__dirname, '../../.env'),
});

const nodeEnv = process.env.NODE_ENV || 'development';

const clientUrls = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((url) => url.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const jwtSecret = (process.env.JWT_SECRET || '').trim();

if (jwtSecret.length < 32) {
  throw new Error(
    'JWT_SECRET is missing or too short. Check backend/.env'
  );
}

// Cloudinary credentials. Required for product image uploads: when any value
// is missing or still a placeholder, uploads are rejected with HTTP 503 and the
// product is not saved.
const cloudinary = {
  cloudName: (process.env.CLOUDINARY_CLOUD_NAME || '').trim(),
  apiKey: (process.env.CLOUDINARY_API_KEY || '').trim(),
  apiSecret: (process.env.CLOUDINARY_API_SECRET || '').trim(),
};

const mongoUri = process.env.MONGO_URI?.trim();

if (!mongoUri) {
  throw new Error('MONGO_URI is missing in backend/.env');
}

export const env = {
  nodeEnv,
  isProduction: nodeEnv === 'production',
  port: Number(process.env.PORT) || 5000,
  mongoUri,
  clientUrls,
  clientUrl: clientUrls[0] ?? 'http://localhost:5173',
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  cloudinary,
  // Optional SMTP settings used to email password-reset links. When SMTP_HOST
  // is not configured the reset link is logged on the server instead (dev).
  mail: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT) || 587,
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || 'AFS Commerce <no-reply@afscommerce.com.np>',
  },
};
