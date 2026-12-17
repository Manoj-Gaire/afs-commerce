import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import User from '../models/User.js';
import { env } from '../config/env.js';
import {
  AUTH_COOKIE_NAME,
  clearAuthCookie,
  isTokenRevoked,
} from '../utils/auth.js';

const unauthorized = (res, message) =>
  res.status(401).json({ success: false, message });

const getRequestToken = (req) => {
  let token = req.cookies ? req.cookies[AUTH_COOKIE_NAME] : undefined;

  if (!token) {
    const header = req.headers.authorization;
    if (typeof header === 'string' && header.startsWith('Bearer ')) {
      token = header.slice(7).trim();
    }
  }

  return token;
};

export const protect = async (req, res, next) => {
  try {
    const token = getRequestToken(req);

    if (!token) {
      return unauthorized(res, 'Not authenticated. Please sign in.');
    }

    if (isTokenRevoked(token)) {
      clearAuthCookie(res);
      return unauthorized(res, 'Your session has ended. Please sign in again.');
    }

    let payload;
    try {
      payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
    } catch (error) {
      clearAuthCookie(res);
      const message =
        error?.name === 'TokenExpiredError'
          ? 'Your session has expired. Please sign in again.'
          : 'Invalid authentication token.';
      return unauthorized(res, message);
    }

    if (!payload?.sub || !mongoose.isValidObjectId(payload.sub)) {
      clearAuthCookie(res);
      return unauthorized(res, 'Invalid authentication token.');
    }

    const user = await User.findById(payload.sub);
    if (!user) {
      clearAuthCookie(res);
      return unauthorized(res, 'Your account could not be found. Please sign in again.');
    }

    // Always use the role stored in the database, never the JWT claim alone.
    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
};

// Populates req.user when a valid session is present, but never rejects the
// request. Used on public read routes that behave differently for admins
// (for example GET /api/products?includeInactive=1).
export const protectOptional = async (req, res, next) => {
  try {
    const token = getRequestToken(req);
    if (!token || isTokenRevoked(token)) return next();

    let payload;
    try {
      payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
    } catch {
      return next();
    }

    if (!payload?.sub || !mongoose.isValidObjectId(payload.sub)) return next();

    const user = await User.findById(payload.sub);
    if (user) req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
};

export const authorizeAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Access denied. Administrator privileges are required.',
    });
  }
  return next();
};

export default protect;
