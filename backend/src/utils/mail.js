import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

/**
 * Send a password-reset email when SMTP is configured. Without SMTP settings
 * (typical local development) the reset link is printed to the server log so
 * the flow remains testable end-to-end.
 */
export const sendPasswordResetEmail = async ({ to, resetUrl }) => {
  if (!env.mail.host) {
    console.log(`[password-reset] No SMTP configured — reset link for ${to}: ${resetUrl}`);
    return false;
  }

  const transporter = nodemailer.createTransport({
    host: env.mail.host,
    port: env.mail.port,
    secure: env.mail.port === 465,
    auth: env.mail.user ? { user: env.mail.user, pass: env.mail.pass } : undefined,
  });

  await transporter.sendMail({
    from: env.mail.from,
    to,
    subject: 'Reset your AFS Commerce password',
    text: [
      'We received a request to reset your AFS Commerce password.',
      '',
      `Open this link within 1 hour to choose a new password: ${resetUrl}`,
      '',
      'If you did not request this, you can ignore this email — your password will not change.',
    ].join('\n'),
  });
  return true;
};
