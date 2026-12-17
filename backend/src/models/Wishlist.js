import mongoose from 'mongoose';

const wishlistSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    items: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Product',
        },
      ],
      default: [],
      validate: {
        validator: (value) => Array.isArray(value) && value.length <= 200,
        message: 'A wishlist can contain at most 200 products.',
      },
    },
  },
  { timestamps: true },
);

const Wishlist = mongoose.model('Wishlist', wishlistSchema);

export default Wishlist;
