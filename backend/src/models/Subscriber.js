import mongoose from 'mongoose';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const subscriberSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: [true, 'Email address is required.'],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: [254, 'Email address is too long.'],
      match: [EMAIL_PATTERN, 'Please provide a valid email address.'],
    },
  },
  { timestamps: true },
);

const Subscriber = mongoose.model('Subscriber', subscriberSchema);

export default Subscriber;
