/**
 * Centralised delivery charge configuration for the storefront.
 * Both CartPage and CheckoutPage import from here so delivery pricing
 * is consistent across the app.
 */
export const FREE_SHIPPING_THRESHOLD = 5000;
export const SHIPPING_FEE = 150;
export const DELIVERY_CURRENCY = 'NPR';

/** Compute the delivery charge for a given subtotal. */
export function computeDeliveryCharge(subtotal) {
  const amount = Number(subtotal) || 0;
  return amount >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
}

export default {
  FREE_SHIPPING_THRESHOLD,
  SHIPPING_FEE,
  DELIVERY_CURRENCY,
  computeDeliveryCharge,
};