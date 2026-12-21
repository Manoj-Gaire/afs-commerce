/**
 * Shared order validation + status rules.
 *
 * Used by both the checkout validation endpoint and the order controller so
 * the customer sees identical rules before and during order placement.
 */

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const ORDER_STATUS_LABELS = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  processing: 'Processing',
  shipped: 'Shipped',
  out_for_delivery: 'Out for Delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

export const statusLabel = (status) =>
  ORDER_STATUS_LABELS[status] ??
  (typeof status === 'string' && status
    ? status
        .split('_')
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(' ')
    : '');

// Customer cancellation eligibility. Admins can move an order to any status
// directly from the dashboard, while customers may cancel any non-terminal
// order; delivered and cancelled are terminal for customers.
export const ORDER_STATUS_TRANSITIONS = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['out_for_delivery', 'cancelled'],
  out_for_delivery: ['delivered', 'cancelled'],
  delivered: [],
  cancelled: [],
};

export const roundMoney = (value) => Math.round((Number(value) || 0) * 100) / 100;

const ADDRESS_LIMITS = [
  ['name', 'Full name', 80],
  ['email', 'Email address', 120],
  ['phone', 'Phone number', 30],
  ['altPhone', 'Alternative phone number', 30],
  ['province', 'Province', 80],
  ['district', 'District', 80],
  ['city', 'City / Municipality', 80],
  ['address', 'Full delivery address', 250],
  ['landmark', 'Landmark', 250],
  ['country', 'Country', 80],
  ['instructions', 'Delivery instructions', 500],
];

const REQUIRED_ADDRESS_FIELDS = [
  ['name', 'Full name'],
  ['email', 'Email address'],
  ['phone', 'Phone number'],
  ['province', 'Province'],
  ['district', 'District'],
  ['city', 'City / Municipality'],
  ['address', 'Full delivery address'],
];

/**
 * Validate and normalise customer + shipping information submitted with an
 * order or checkout validation request.
 *
 * Accepts the flat `shippingAddress` payload used by the checkout form (and
 * previously stored orders) and returns:
 *   - `errors`: [{ field: 'shippingAddress.<field>', message }]
 *   - `shippingAddress`: clean delivery address
 *   - `customerDetails`: clean contact snapshot
 */
export function validateCustomerAndShipping(rawAddress) {
  const source =
    rawAddress && typeof rawAddress === 'object' && !Array.isArray(rawAddress)
      ? rawAddress
      : {};
  const str = (value) => (typeof value === 'string' ? value.trim() : '');

  const clean = {
    name: str(source.name),
    email: str(source.email).toLowerCase(),
    phone: str(source.phone),
    altPhone: str(source.altPhone),
    province: str(source.province),
    district: str(source.district),
    city: str(source.city),
    address: str(source.address),
    landmark: str(source.landmark),
    country: str(source.country) || 'Nepal',
    instructions: str(source.instructions),
  };

  const errors = [];

  for (const [field, label] of REQUIRED_ADDRESS_FIELDS) {
    if (!clean[field]) {
      errors.push({
        field: `shippingAddress.${field}`,
        message: `${label} is required.`,
      });
    }
  }

  for (const [field, label, max] of ADDRESS_LIMITS) {
    if (clean[field].length > max) {
      errors.push({
        field: `shippingAddress.${field}`,
        message: `${label} must be ${max} characters or fewer.`,
      });
    }
  }

  if (
    clean.email &&
    clean.email.length <= 120 &&
    !EMAIL_PATTERN.test(clean.email)
  ) {
    errors.push({
      field: 'shippingAddress.email',
      message: 'Please enter a valid email address.',
    });
  }

  if (clean.phone && clean.phone.replace(/\D/g, '').length < 7) {
    errors.push({
      field: 'shippingAddress.phone',
      message: 'Please enter a valid phone number.',
    });
  }

  if (
    clean.altPhone &&
    clean.altPhone.length <= 30 &&
    clean.altPhone.replace(/\D/g, '').length < 7
  ) {
    errors.push({
      field: 'shippingAddress.altPhone',
      message: 'Please enter a valid alternative phone number.',
    });
  }

  return {
    errors,
    shippingAddress: clean,
    customerDetails: {
      name: clean.name,
      email: clean.email,
      phone: clean.phone,
      altPhone: clean.altPhone,
    },
  };
}

export default {
  EMAIL_PATTERN,
  ORDER_STATUS_LABELS,
  ORDER_STATUS_TRANSITIONS,
  statusLabel,
  roundMoney,
  validateCustomerAndShipping,
};
