import mongoose from 'mongoose';

export const ORDER_STATUSES = [
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
];

export const PAYMENT_STATUSES = ['pending', 'paid', 'failed', 'refunded'];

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

const orderSchema = new mongoose.Schema(
  {
    // Human-readable, unique order number shown to customers and admins.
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
    items: {
      type: [orderItemSchema],
      validate: {
        validator: (value) => Array.isArray(value) && value.length > 0,
        message: 'An order must contain at least one item.',
      },
    },
    subtotal: { type: Number, required: true, min: 0 },
    shippingFee: { type: Number, required: true, min: 0, default: 0 },
    total: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ORDER_STATUSES,
      default: 'pending',
    },
    shippingAddress: {
      name: { type: String, required: true, trim: true },
      email: { type: String, trim: true, lowercase: true, default: '' },
      phone: { type: String, required: true, trim: true },
      province: { type: String, trim: true, maxlength: 80, default: '' },
      district: { type: String, trim: true, maxlength: 80, default: '' },
      address: { type: String, required: true, trim: true },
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
  { timestamps: true },
);

orderSchema.index(
  { requestId: 1 },
  { unique: true, sparse: true, name: 'order_request_unique' },
);
orderSchema.index({ createdAt: -1 });

const Order = mongoose.model('Order', orderSchema);

export default Order;
