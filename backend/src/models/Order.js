import mongoose from 'mongoose';

// Lifecycle order. Cancellation is allowed from any non-terminal status
// (see ORDER_STATUS_TRANSITIONS in utils/orderValidation.js).
export const ORDER_STATUSES = [
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'out_for_delivery',
  'delivered',
  'cancelled',
];

export const PAYMENT_STATUSES = ['pending', 'paid', 'failed', 'refunded'];

export const STATUS_UPDATED_BY = ['system', 'admin', 'customer'];

const orderItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    name: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    quantity: {
      type: Number,
      required: true,
      min: [1, 'Quantity must be at least 1.'],
      validate: {
        validator: Number.isInteger,
        message: 'Quantity must be a whole number.',
      },
    },
    // Snapshot of the selected variant so later catalog edits never change
    // what the customer actually ordered.
    selectedSize: { type: String, default: '', trim: true, maxlength: 40 },
    selectedColor: { type: String, default: '', trim: true, maxlength: 40 },
    image: { type: String, default: '' },
  },
  { _id: false },
);

// Every status change is appended here. The array is the audit trail shown on
// the customer tracking timeline and in the admin order detail modal.
const statusHistorySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ORDER_STATUSES,
      required: true,
    },
    updatedAt: {
      type: Date,
      default: Date.now,
      required: true,
    },
    updatedBy: {
      type: String,
      enum: STATUS_UPDATED_BY,
      default: 'system',
    },
    // The admin/customer account that performed the change (when applicable).
    updatedByUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    note: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
  },
  { _id: false },
);

const orderSchema = new mongoose.Schema(
  {
    // Human-readable, unique order number shown to customers and admins.
    // Also exposed as the `orderId` virtual in API responses.
    orderNumber: {
      type: String,
      trim: true,
      unique: true,
      sparse: true,
      maxlength: 60,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    // Client-generated key used to make order placement idempotent and stop
    // double submits / retried requests from creating duplicate orders.
    requestId: {
      type: String,
      trim: true,
      maxlength: 160,
      default: undefined,
    },
    // Snapshot of who placed the order (kept separate from the delivery
    // address so reports/admin views can read contact info directly).
    customerDetails: {
      name: { type: String, trim: true, maxlength: 80, default: '' },
      email: { type: String, trim: true, lowercase: true, maxlength: 120, default: '' },
      phone: { type: String, trim: true, maxlength: 30, default: '' },
      altPhone: { type: String, trim: true, maxlength: 30, default: '' },
    },
    items: {
      type: [orderItemSchema],
      validate: {
        validator: (value) => Array.isArray(value) && value.length > 0,
        message: 'An order must contain at least one item.',
      },
    },
    subtotal: { type: Number, required: true, min: 0 },
    shippingFee: { type: Number, required: true, min: 0, default: 0 },
    discount: { type: Number, required: true, min: 0, default: 0 },
    total: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ORDER_STATUSES,
      default: 'pending',
      index: true,
    },
    statusHistory: {
      type: [statusHistorySchema],
      default: [],
    },
    shippingAddress: {
      name: { type: String, required: true, trim: true },
      email: { type: String, trim: true, lowercase: true, default: '' },
      phone: { type: String, required: true, trim: true },
      altPhone: { type: String, trim: true, maxlength: 30, default: '' },
      province: { type: String, trim: true, maxlength: 80, default: '' },
      district: { type: String, trim: true, maxlength: 80, default: '' },
      address: { type: String, required: true, trim: true },
      landmark: { type: String, trim: true, maxlength: 250, default: '' },
      city: { type: String, required: true, trim: true },
      country: { type: String, trim: true, maxlength: 80, default: '' },
      instructions: { type: String, trim: true, maxlength: 500, default: '' },
    },
    paymentMethod: {
      type: String,
      enum: ['cod'],
      default: 'cod',
    },
    paymentStatus: {
      type: String,
      enum: PAYMENT_STATUSES,
      default: 'pending',
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

// Spec-friendly aliases so API consumers can use either naming convention.
orderSchema.virtual('orderId').get(function orderIdVirtual() {
  return this.orderNumber ?? '';
});
orderSchema.virtual('orderStatus').get(function orderStatusVirtual() {
  return this.status;
});
orderSchema.virtual('shippingCost').get(function shippingCostVirtual() {
  return this.shippingFee;
});
orderSchema.virtual('totalAmount').get(function totalAmountVirtual() {
  return this.total;
});

orderSchema.index(
  { requestId: 1 },
  { unique: true, sparse: true, name: 'order_request_unique' },
);
orderSchema.index({ createdAt: -1 });
orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1 });

const Order = mongoose.model('Order', orderSchema);

export default Order;
