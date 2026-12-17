import { env } from './env.js';

/**
 * Centralised delivery charge configuration.
 * All checkout and cart modules should import these values from here
 * instead of hardcoding them.
 */
export const FREE_SHIPPING_THRESHOLD_NPR =
  Number(process.env.FREE_SHIPPING_THRESHOLD_NPR) || 5000;

export const SHIPPING_FEE_NPR = Number(process.env.SHIPPING_FEE_NPR) || 150;

export const DELIVERY_CURRENCY = 'NPR';

/**
 * Compute the delivery charge for a given subtotal.
 * Returns 0 when the subtotal meets the free-shipping threshold.
 */
export function computeDeliveryCharge(subtotal) {
  const amount = Number(subtotal) || 0;
  return amount >= FREE_SHIPPING_THRESHOLD_NPR ? 0 : SHIPPING_FEE_NPR;
}

export default {
  FREE_SHIPPING_THRESHOLD_NPR,
  SHIPPING_FEE_NPR,
  DELIVERY_CURRENCY,
  computeDeliveryCharge,
};