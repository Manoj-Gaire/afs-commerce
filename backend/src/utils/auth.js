import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export const AUTH_COOKIE_NAME = 'afs_session';

const DURATION_UNITS = {
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
};

const DEFAULT_SESSION_MS = 7 * DURATION_UNITS.d;

export const parseDuration = (value, fallbackMs = DEFAULT_SESSION_MS) => {
  if (typeof value !== 'string') return fallbackMs;
  const match = value.trim().match(/^(\d+)([smhd])$/i);
  if (!match) return fallbackMs;
  const amount = Number(match[1]);
  const unit = DURATION_UNITS[match[2].toLowerCase()];
  if (!Number.isFinite(amount) || !unit) return fallbackMs;
  return amount * unit;
};

export const signToken = (user) =>
  jwt.sign({ sub: user._id.toString(), role: user.role }, env.jwtSecret, {
    algorithm: 'HS256',
    expiresIn: env.jwtExpiresIn,
  });

const baseCookieOptions = () => ({
  httpOnly: true,
  secure: env.isProduction,
  sameSite: env.isProduction ? 'none' : 'lax',
  path: '/',
});

export const setAuthCookie = (res, token) => {
  res.cookie(AUTH_COOKIE_NAME, token, {
    ...baseCookieOptions(),
    maxAge: parseDuration(env.jwtExpiresIn),
  });
};

export const clearAuthCookie = (res) => {
  res.clearCookie(AUTH_COOKIE_NAME, baseCookieOptions());
};

// Revoked-token list so logout also invalidates a token that a client
// kept (stateless JWTs otherwise stay valid until they expire).
// Entries are keyed by the token's SHA-256 hash and pruned once the
// token's own expiry passes. Single-process store: a restart forgets
// revocations, after which unexpired tokens would work again.
const revokedTokens = new Map();

const pruneRevokedTokens = () => {
  const now = Date.now();
  for (const [hash, expiresAt] of revokedTokens) {
    if (expiresAt <= now) revokedTokens.delete(hash);
  }
};

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

export const revokeToken = (token) => {
  if (typeof token !== 'string' || !token) return;
  pruneRevokedTokens();
  let expiresAt = Date.now() + DEFAULT_SESSION_MS;
  try {
    const payload = jwt.decode(token);
    if (payload?.exp) expiresAt = payload.exp * 1000;
  } catch {
    /* keep the default expiry for undecodable tokens */
  }
  if (expiresAt > Date.now()) revokedTokens.set(hashToken(token), expiresAt);
};

export const isTokenRevoked = (token) => {
  if (typeof token !== 'string' || !token) return false;
  pruneRevokedTokens();
  return revokedTokens.has(hashToken(token));
};

export const serializeUser = (user) => ({
  id: user._id ? user._id.toString() : user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  createdAt: user.createdAt,
});
