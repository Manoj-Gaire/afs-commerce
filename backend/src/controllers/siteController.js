import Subscriber from '../models/Subscriber.js';
import ContactMessage from '../models/ContactMessage.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const normalizeEmail = (value) =>
  typeof value === 'string' ? value.trim().toLowerCase() : '';

const badRequest = (res, message, errors) =>
  res.status(400).json({ success: false, message, ...(errors ? { errors } : {}) });

// POST /api/newsletter/subscribe
export const subscribeNewsletter = async (req, res, next) => {
  try {
    const cleanEmail = normalizeEmail(req.body?.email);
    if (!cleanEmail) {
      return badRequest(res, 'Email address is required.', [
        { field: 'email', message: 'Email address is required.' },
      ]);
    }
    if (cleanEmail.length > 254 || !EMAIL_PATTERN.test(cleanEmail)) {
      return badRequest(res, 'Please provide a valid email address.', [
        { field: 'email', message: 'Please provide a valid email address.' },
      ]);
    }

    const existing = await Subscriber.findOne({ email: cleanEmail }).select('_id').lean();
    if (existing) {
      return res.status(200).json({
        success: true,
        message: 'You are already subscribed to the AFS Commerce newsletter.',
      });
    }

    await Subscriber.create({ email: cleanEmail });
    return res.status(201).json({
      success: true,
      message: 'Thank you — you are subscribed. Welcome to the AFS community.',
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(200).json({
        success: true,
        message: 'You are already subscribed to the AFS Commerce newsletter.',
      });
    }
    return next(error);
  }
};

// POST /api/contact
export const sendContactMessage = async (req, res, next) => {
  try {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim().replace(/\s+/g, ' ') : '';
    const cleanEmail = normalizeEmail(req.body?.email);
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    const errors = [];

    if (!name) errors.push({ field: 'name', message: 'Please enter your name.' });
    else if (name.length > 80) errors.push({ field: 'name', message: 'Name must be 80 characters or fewer.' });

    if (!cleanEmail) errors.push({ field: 'email', message: 'Email address is required.' });
    else if (cleanEmail.length > 254 || !EMAIL_PATTERN.test(cleanEmail)) {
      errors.push({ field: 'email', message: 'Please provide a valid email address.' });
    }

    if (!message) errors.push({ field: 'message', message: 'Please write a short message.' });
    else if (message.length < 10) {
      errors.push({ field: 'message', message: 'Please write a short message (at least 10 characters).' });
    } else if (message.length > 2000) {
      errors.push({ field: 'message', message: 'Message must be 2000 characters or fewer.' });
    }

    if (errors.length > 0) return badRequest(res, errors[0].message, errors);

    await ContactMessage.create({ name, email: cleanEmail, message });
    return res.status(201).json({
      success: true,
      message: 'Thank you — your message has been sent. We reply within one business day.',
    });
  } catch (error) {
    return next(error);
  }
};
