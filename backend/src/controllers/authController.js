import crypto from 'node:crypto';
import User from '../models/User.js';
import { env } from '../config/env.js';
import { sendPasswordResetEmail } from '../utils/mail.js';
import {
  AUTH_COOKIE_NAME,
  clearAuthCookie,
  revokeToken,
  serializeUser,
  setAuthCookie,
  signToken,
} from '../utils/auth.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BCRYPT_MAX_BYTES = 72;

const normalizeEmail = (value) =>
  typeof value === 'string' ? value.trim().toLowerCase() : '';

const normalizeName = (value) =>
  typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';

export const register = async (req, res, next) => {
  try {
    const { name, email, password } = req.body ?? {};
    const cleanName = normalizeName(name);
    const cleanEmail = normalizeEmail(email);
    const errors = [];

    if (!cleanName) {
      errors.push({ field: 'name', message: 'Full name is required.' });
    } else if (cleanName.length < 2) {
      errors.push({ field: 'name', message: 'Full name must be at least 2 characters.' });
    } else if (cleanName.length > 80) {
      errors.push({ field: 'name', message: 'Full name must be 80 characters or fewer.' });
    }

    if (!cleanEmail) {
      errors.push({ field: 'email', message: 'Email address is required.' });
    } else if (cleanEmail.length > 254 || !EMAIL_PATTERN.test(cleanEmail)) {
      errors.push({ field: 'email', message: 'Please provide a valid email address.' });
    }

    if (typeof password !== 'string' || password.length === 0) {
      errors.push({ field: 'password', message: 'Password is required.' });
    } else if (password.length < 8) {
      errors.push({ field: 'password', message: 'Password must be at least 8 characters.' });
    } else if (Buffer.byteLength(password, 'utf8') > BCRYPT_MAX_BYTES) {
      errors.push({
        field: 'password',
        message: 'Password is too long. Use 72 bytes (characters) or fewer.',
      });
    }

    if (errors.length > 0) {
      return res.status(400).json({
        success: false,
        message: errors[0].message,
        errors,
      });
    }

    const existing = await User.findOne({ email: cleanEmail }).select('_id').lean();
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.',
        errors: [{ field: 'email', message: 'An account with this email already exists.' }],
      });
    }

    // Role is forced to "customer"; any client-supplied role is ignored.
    const user = await User.create({
      name: cleanName,
      email: cleanEmail,
      password,
      role: 'customer',
    });

    return res.status(201).json({
      success: true,
      message: 'Your account has been created successfully.',
      user: serializeUser(user),
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.',
        errors: [{ field: 'email', message: 'An account with this email already exists.' }],
      });
    }

    if (error?.name === 'ValidationError') {
      const details = Object.values(error.errors ?? {}).map((detail) => ({
        field: detail.path,
        message: detail.message,
      }));
      return res.status(400).json({
        success: false,
        message: details[0]?.message || 'Please check the submitted details.',
        errors: details,
      });
    }

    return next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body ?? {};
    const cleanEmail = normalizeEmail(email);

    if (!cleanEmail || typeof password !== 'string' || password.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.',
      });
    }

    const user = await User.findOne({ email: cleanEmail }).select('+password');
    const isValid = user ? await user.comparePassword(password) : false;

    if (!user || !isValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const token = signToken(user);
    setAuthCookie(res, token);

    return res.status(200).json({
      success: true,
      message: 'Signed in successfully.',
      user: serializeUser(user),
    });
  } catch (error) {
    return next(error);
  }
};

export const getMe = async (req, res) => {
  return res.status(200).json({
    success: true,
    user: serializeUser(req.user),
  });
};

// PATCH /api/auth/me — update the signed-in user's name (and email).
export const updateMe = async (req, res, next) => {
  try {
    const errors = [];
    const updates = {};

    if (req.body?.name !== undefined) {
      const cleanName = normalizeName(req.body.name);
      if (!cleanName) {
        errors.push({ field: 'name', message: 'Full name is required.' });
      } else if (cleanName.length < 2) {
        errors.push({ field: 'name', message: 'Full name must be at least 2 characters.' });
      } else if (cleanName.length > 80) {
        errors.push({ field: 'name', message: 'Full name must be 80 characters or fewer.' });
      } else {
        updates.name = cleanName;
      }
    }

    if (req.body?.email !== undefined) {
      const cleanEmail = normalizeEmail(req.body.email);
      if (!cleanEmail) {
        errors.push({ field: 'email', message: 'Email address is required.' });
      } else if (cleanEmail.length > 254 || !EMAIL_PATTERN.test(cleanEmail)) {
        errors.push({ field: 'email', message: 'Please provide a valid email address.' });
      } else {
        updates.email = cleanEmail;
      }
    }

    // Role is never client-writable through this endpoint.
    if (errors.length > 0) {
      return res.status(400).json({
        success: false,
        message: errors[0].message,
        errors,
      });
    }
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Nothing to update.',
      });
    }

    if (updates.email && updates.email !== req.user.email) {
      const existing = await User.findOne({ email: updates.email }).select('_id').lean();
      if (existing) {
        return res.status(409).json({
          success: false,
          message: 'An account with this email already exists.',
          errors: [{ field: 'email', message: 'An account with this email already exists.' }],
        });
      }
    }

    const user = await User.findByIdAndUpdate(req.user._id, updates, {
      new: true,
      runValidators: true,
    });

    return res.status(200).json({
      success: true,
      message: 'Profile updated successfully.',
      user: serializeUser(user),
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.',
        errors: [{ field: 'email', message: 'An account with this email already exists.' }],
      });
    }
    return next(error);
  }
};

// POST /api/auth/forgot-password — always returns the same generic message
// so the endpoint cannot be used to probe which emails have accounts.
export const forgotPassword = async (req, res, next) => {
  try {
    const cleanEmail = normalizeEmail(req.body?.email);
    const genericMessage =
      'If an account exists for that email address, a password reset link has been sent.';

    if (!cleanEmail || cleanEmail.length > 254 || !EMAIL_PATTERN.test(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid email address.',
      });
    }

    const user = await User.findOne({ email: cleanEmail });
    if (user) {
      const rawToken = crypto.randomBytes(32).toString('hex');
      user.passwordResetToken = crypto
        .createHash('sha256')
        .update(rawToken)
        .digest('hex');
      user.passwordResetExpires = new Date(Date.now() + 60 * 60 * 1000);
      await user.save();

      const resetUrl = `${env.clientUrl}/reset-password?token=${rawToken}`;
      try {
        await sendPasswordResetEmail({ to: user.email, resetUrl });
      } catch (mailError) {
        // The generic response must not leak delivery failures; the operator
        // can see the failure in the server log.
        console.error(`Failed to send password reset email: ${mailError.message}`);
      }
    }

    return res.status(200).json({ success: true, message: genericMessage });
  } catch (error) {
    return next(error);
  }
};

// POST /api/auth/reset-password — token is single-use and expires after 1h.
export const resetPassword = async (req, res, next) => {
  try {
    const token = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
    const password = req.body?.password;

    if (!token) {
      return res.status(400).json({
        success: false,
        message: 'A password reset token is required.',
      });
    }
    if (typeof password !== 'string' || password.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Password is required.',
        errors: [{ field: 'password', message: 'Password is required.' }],
      });
    }
    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters.',
        errors: [{ field: 'password', message: 'Password must be at least 8 characters.' }],
      });
    }
    if (Buffer.byteLength(password, 'utf8') > BCRYPT_MAX_BYTES) {
      return res.status(400).json({
        success: false,
        message: 'Password is too long. Use 72 bytes (characters) or fewer.',
        errors: [
          { field: 'password', message: 'Password is too long. Use 72 bytes (characters) or fewer.' },
        ],
      });
    }

    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
    const user = await User.findOne({
      passwordResetToken: hashedToken,
      passwordResetExpires: { $gt: new Date() },
    }).select('+passwordResetToken +passwordResetExpires');

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'This password reset link is invalid or has expired. Please request a new one.',
      });
    }

    user.password = password; // pre-save hook hashes it with bcrypt
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    await user.save();

    const sessionToken = signToken(user);
    setAuthCookie(res, sessionToken);

    return res.status(200).json({
      success: true,
      message: 'Your password has been reset successfully.',
      user: serializeUser(user),
    });
  } catch (error) {
    if (error?.name === 'ValidationError') {
      const details = Object.values(error.errors ?? {}).map((detail) => ({
        field: detail.path,
        message: detail.message,
      }));
      return res.status(400).json({
        success: false,
        message: details[0]?.message || 'Please check the submitted details.',
        errors: details,
      });
    }
    return next(error);
  }
};

export const logout = (req, res) => {
  let token = req.cookies ? req.cookies[AUTH_COOKIE_NAME] : undefined;
  if (!token) {
    const header = req.headers.authorization;
    if (typeof header === 'string' && header.startsWith('Bearer ')) {
      token = header.slice(7).trim();
    }
  }
  if (token) revokeToken(token);
  clearAuthCookie(res);
  return res.status(200).json({
    success: true,
    message: 'Signed out successfully.',
  });
};
