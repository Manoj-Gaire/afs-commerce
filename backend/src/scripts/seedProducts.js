import dns from 'node:dns';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import Product from '../models/Product.js';

// Same public-DNS workaround as server.js so Atlas SRV resolution works.
dns.setServers(['8.8.8.8', '1.1.1.1']);

// MongoDB stores image metadata, not binaries. External seed images have no
// Cloudinary public ID; seeded products use the canonical object shape anyway.
const img = (id) => ({
  url: `https://images.unsplash.com/${id}?w=900&h=1100&fit=crop`,
  public_id: '',
});

const SAMPLE_PRODUCTS = [
  {
    name: 'Classic White Cotton Shirt',
    price: 4990,
    compareAtPrice: 6990,
    description:
      'A timeless crisp white cotton shirt tailored for everyday elegance. Breathable fabric, classic collar, and a relaxed fit that works from office to evening.',
    category: 'men',
    stock: 24,
    images: [img('photo-1596755094514-f87e34085b2c')],
    badge: 'Sale',
    rating: 4.5,
    ratingCount: 128,
    soldCount: 214,
  },
  {
    name: 'Minimal Leather Tote Bag',
    price: 8990,
    compareAtPrice: null,
    description:
      'Handcrafted minimal leather tote with a spacious interior. Perfect for work, shopping, or weekend getaways, and ages beautifully with use.',
    category: 'bags',
    stock: 14,
    images: [img('photo-1548036328-c9fa89d128fa')],
    badge: 'Best Seller',
    rating: 4.8,
    ratingCount: 94,
    soldCount: 186,
  },
  {
    name: 'Premium Running Shoes',
    price: 12990,
    compareAtPrice: 15990,
    description:
      'Lightweight running shoes with responsive cushioning and a breathable mesh upper. Designed for comfort and performance on every stride.',
    category: 'shoes',
    stock: 31,
    images: [img('photo-1542291026-7eec264c27ff')],
    badge: 'Best Seller',
    rating: 4.7,
    ratingCount: 210,
    soldCount: 342,
  },
  {
    name: 'Silk Evening Dress',
    price: 15990,
    compareAtPrice: 19990,
    description:
      'An elegant silk evening dress with a flowing silhouette and a sophisticated neckline. Made for special occasions and memorable nights.',
    category: 'women',
    stock: 9,
    images: [img('photo-1515886657613-9f3515b0c78f')],
    badge: 'Sale',
    rating: 4.9,
    ratingCount: 67,
    soldCount: 58,
  },
  {
    name: 'Leather Bifold Wallet',
    price: 3490,
    compareAtPrice: null,
    description:
      'A slim leather bifold wallet with multiple card slots and a secure bill compartment. Minimal design, maximum utility.',
    category: 'accessories',
    stock: 47,
    images: [img('photo-1627123424574-724758594e73')],
    badge: '',
    rating: 4.6,
    ratingCount: 153,
    soldCount: 268,
  },
  {
    name: 'Minimalist Leather Watch',
    price: 9990,
    compareAtPrice: 12990,
    description:
      'A clean minimalist watch with a genuine leather strap and a simple dial. A refined accessory for any wrist.',
    category: 'watches',
    stock: 18,
    images: [img('photo-1523275335684-37898b6baf30')],
    badge: 'Sale',
    rating: 4.7,
    ratingCount: 89,
    soldCount: 121,
  },
  {
    name: 'Vintage Denim Jacket',
    price: 7990,
    compareAtPrice: null,
    description:
      'A classic vintage-washed denim jacket with durable stitching and a relaxed fit. Layer it over anything for instant style.',
    category: 'men',
    stock: 16,
    images: [img('photo-1576871337633-b93f432174d3')],
    badge: '',
    rating: 4.4,
    ratingCount: 76,
    soldCount: 97,
  },
  {
    name: 'Summer Floral Sundress',
    price: 6990,
    compareAtPrice: null,
    description:
      'A lightweight floral sundress with a breezy fit and delicate print. Ideal for warm days and casual outings.',
    category: 'women',
    stock: 22,
    images: [img('photo-1517766027187-674e07cd7d3a')],
    badge: 'New',
    rating: 4.8,
    ratingCount: 142,
    soldCount: 64,
  },
  {
    name: 'Canvas Sneakers',
    price: 5990,
    compareAtPrice: null,
    description:
      'Clean canvas sneakers with a rubber sole and a timeless silhouette. Comfortable enough for all-day wear.',
    category: 'shoes',
    stock: 38,
    images: [img('photo-1608223588889-99869cc0715a')],
    badge: '',
    rating: 4.5,
    ratingCount: 187,
    soldCount: 231,
  },
  {
    name: 'Wool Blend Scarf',
    price: 2490,
    compareAtPrice: null,
    description:
      'A soft wool blend scarf in a neutral tone. Warm, lightweight, and easy to style with any outfit. Currently out of stock.',
    category: 'accessories',
    stock: 0,
    images: [img('photo-1585468153221-3c08911a9d79')],
    badge: '',
    rating: 4.3,
    ratingCount: 61,
    soldCount: 83,
  },
  {
    name: 'Wireless Headphones',
    price: 11990,
    compareAtPrice: 14990,
    description:
      'Over-ear wireless headphones with noise isolation, deep bass, and up to 40 hours of playback. Foldable design for travel.',
    category: 'electronics',
    stock: 27,
    images: [img('photo-1505740420928-5e560c06d30e')],
    badge: 'Sale',
    rating: 4.8,
    ratingCount: 326,
    soldCount: 412,
  },
  {
    name: 'Smart Watch',
    price: 15990,
    compareAtPrice: 19990,
    description:
      'A smart watch with fitness tracking, heart-rate monitoring, notifications, and a bright always-on display. Water resistant.',
    category: 'electronics',
    stock: 19,
    images: [img('photo-1546868871-7041f2a55e12')],
    badge: 'New',
    rating: 4.6,
    ratingCount: 158,
    soldCount: 176,
  },
  {
    name: 'Luxury Perfume 50ml',
    price: 8990,
    compareAtPrice: null,
    description:
      'A refined long-lasting fragrance with notes of bergamot, cedarwood, and amber. Presented in a gift-ready bottle.',
    category: 'beauty',
    stock: 21,
    images: [img('photo-1541643600914-78b084683601')],
    badge: '',
    rating: 4.7,
    ratingCount: 112,
    soldCount: 143,
  },
  {
    name: 'Hydrating Face Serum',
    price: 3490,
    compareAtPrice: 4490,
    description:
      'A lightweight hydrating face serum with hyaluronic acid for daily glow and deep moisture. Suitable for all skin types.',
    category: 'beauty',
    stock: 4,
    images: [img('photo-1620916566398-39f1143ab7be')],
    badge: 'Sale',
    rating: 4.6,
    ratingCount: 203,
    soldCount: 289,
  },
  {
    name: 'Aviator Sunglasses',
    price: 5990,
    compareAtPrice: null,
    description:
      'Classic aviator sunglasses with UV400 lenses and a lightweight metal frame. Timeless style with full eye protection.',
    category: 'accessories',
    stock: 33,
    images: [img('photo-1572635196237-14b3f281503f')],
    badge: '',
    rating: 4.4,
    ratingCount: 71,
    soldCount: 109,
  },
  {
    name: 'Chronograph Steel Watch',
    price: 21990,
    compareAtPrice: 26990,
    description:
      'A precision chronograph with a brushed steel case, leather strap, and Japanese movement. Built to be worn every day.',
    category: 'watches',
    stock: 11,
    images: [img('photo-1523170335258-f5ed11844a49')],
    badge: 'New',
    rating: 4.9,
    ratingCount: 54,
    soldCount: 47,
  },
];

const DAY_MS = 24 * 60 * 60 * 1000;

const seed = async () => {
  await connectDB();

  let created = 0;
  let updated = 0;

  for (let index = 0; index < SAMPLE_PRODUCTS.length; index += 1) {
    const seedData = SAMPLE_PRODUCTS[index];
    const existing = await Product.findOne({ name: seedData.name });

    if (existing) {
      Object.assign(existing, seedData);
      await existing.save();
      updated += 1;
    } else {
      const product = await Product.create(seedData);
      // Spread creation dates over the last few weeks so "New Arrivals"
      // ordering is realistic instead of all sharing one timestamp.
      // Use the raw driver collection: Mongoose timestamps would
      // overwrite a $set createdAt on a model updateOne call.
      const createdAt = new Date(Date.now() - (SAMPLE_PRODUCTS.length - index) * 2 * DAY_MS);
      await mongoose.connection.collection('products').updateOne(
        { _id: product._id },
        { $set: { createdAt } },
      );
      created += 1;
    }
  }

  const total = await Product.countDocuments();
  console.log(`Seed complete: ${created} created, ${updated} updated, ${total} products in total.`);
};

seed()
  .then(async () => {
    await mongoose.disconnect();
    process.exit(0);
  })
  .catch(async (error) => {
    console.error(`Seed failed: ${error.message}`);
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
  });
