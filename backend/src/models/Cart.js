import mongoose from 'mongoose';

const cartItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: [1, 'Quantity must be at least 1.'],
      validate: {
        validator: Number.isInteger,
        message: 'Quantity must be a whole number.',
      },
    },
    // Selected product variant (size / colour). Empty string when not
    // applicable. Two lines are considered the same cart entry only when
    // product, size and colour all match.
    selectedSize: {
      type: String,
      default: '',
      trim: true,
      maxlength: [40, 'Size must be 40 characters or fewer.'],
    },
    selectedColor: {
      type: String,
      default: '',
      trim: true,
      maxlength: [40, 'Colour must be 40 characters or fewer.'],
    },
  },
  { _id: false },
);

const cartSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    items: {
      type: [cartItemSchema],
      default: [],
      validate: {
        validator: (value) => Array.isArray(value) && value.length <= 100,
        message: 'A cart can contain at most 100 distinct products.',
      },
    },
  },
  { timestamps: true },
);

const Cart = mongoose.model('Cart', cartSchema);

export default Cart;
