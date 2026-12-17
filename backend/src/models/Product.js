import mongoose from 'mongoose';

export const PRODUCT_CATEGORIES = [
  'men',
  'women',
  'shoes',
  'bags',
  'accessories',
  'watches',
  'electronics',
  'beauty',
];

// Subcategories per top-level category. A product must choose one of
// these when its category defines any.
export const SUBCATEGORIES = {
  men: ['Tops', 'Bottoms', 'Outerwear', 'Dresses'],
  women: ['Dresses', 'Tops', 'Outerwear', 'Activewear'],
  shoes: ['Sneakers', 'Boots', 'Sandals'],
  bags: ['Totes', 'Clutches', 'Backpacks'],
  accessories: ['Watches', 'Jewelry', 'Belts'],
  watches: ['Watches'],
  electronics: ['Audio', 'Wearables'],
  beauty: ['Skincare', 'Makeup'],
};

// Category labels used by the storefront UI (mirrors frontend CATEGORIES).
export const CATEGORY_LABELS = {
  men: "Men's Fashion",
  women: "Women's Fashion",
  shoes: 'Shoes & Sneakers',
  bags: 'Bags & Accessories',
  accessories: 'Accessories',
  watches: 'Watches',
  electronics: 'Electronics',
  beauty: 'Beauty & Lifestyle',
};

// Canonical stored image shape. Cloudinary binaries live in Cloudinary;
// MongoDB stores only the secure URL and the public ID needed to delete it.
// `_id: false` keeps the stored objects exactly { url, public_id }.
const productImageSchema = new mongoose.Schema(
  {
    url: {
      type: String,
      required: [true, 'Image URL is required.'],
      trim: true,
    },
    public_id: {
      type: String,
      default: '',
      trim: true,
    },
  },
  { _id: false },
);

const imageUrl = (image) =>
  typeof image === 'string'
    ? image
    : typeof image?.url === 'string'
      ? image.url
      : typeof image?.secure_url === 'string'
        ? image.secure_url
        : '';

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Product name is required.'],
      trim: true,
      minlength: [2, 'Product name must be at least 2 characters.'],
      maxlength: [120, 'Product name must be 120 characters or fewer.'],
    },
    price: {
      type: Number,
      required: [true, 'Price is required.'],
      min: [0, 'Price cannot be negative.'],
    },
    compareAtPrice: {
      type: Number,
      default: null,
      min: [0, 'Compare-at price cannot be negative.'],
    },
    description: {
      type: String,
      required: [true, 'Description is required.'],
      trim: true,
      maxlength: [2000, 'Description must be 2000 characters or fewer.'],
    },
    category: {
      type: String,
      required: [true, 'Category is required.'],
      enum: {
        values: PRODUCT_CATEGORIES,
        message: 'Please choose a valid category.',
      },
      lowercase: true,
      trim: true,
    },
    subcategory: {
      type: String,
      default: '',
      trim: true,
      maxlength: [60, 'Subcategory must be 60 characters or fewer.'],
    },
    brand: {
      type: String,
      default: '',
      trim: true,
      maxlength: [80, 'Brand must be 80 characters or fewer.'],
    },
    sku: {
      type: String,
      default: '',
      trim: true,
      uppercase: true,
      maxlength: [60, 'SKU must be 60 characters or fewer.'],
    },
    sizes: {
      type: [String],
      default: [],
      validate: {
        validator: (value) => Array.isArray(value) && value.length <= 20,
        message: 'A product can have at most 20 sizes.',
      },
    },
    colors: {
      type: [String],
      default: [],
      validate: {
        validator: (value) => Array.isArray(value) && value.length <= 20,
        message: 'A product can have at most 20 colors.',
      },
    },
    stock: {
      type: Number,
      required: [true, 'Stock is required.'],
      min: [0, 'Stock cannot be negative.'],
      default: 0,
      validate: {
        validator: Number.isInteger,
        message: 'Stock must be a whole number.',
      },
    },
    images: {
      type: [productImageSchema],
      default: [],
      validate: {
        validator: (value) => Array.isArray(value) && value.length <= 6,
        message: 'A product can have at most 6 images.',
      },
    },
    // Legacy parallel public IDs. Existing documents keep this field; new
    // writes store the public ID inside each `images` entry instead.
    imagePublicIds: {
      type: [String],
      default: [],
      validate: {
        validator: (value) => Array.isArray(value) && value.length <= 6,
        message: 'A product can have at most 6 image public IDs.',
      },
    },
    // Primary image URL (defaults to the first image).
    primaryImage: {
      type: String,
      default: '',
    },
    // Free-form search keywords / tags.
    tags: {
      type: [String],
      default: [],
      validate: {
        validator: (value) => Array.isArray(value) && value.length <= 20,
        message: 'A product can have at most 20 tags.',
      },
    },
    badge: {
      type: String,
      enum: ['', 'New', 'Best Seller', 'Sale'],
      default: '',
      trim: true,
    },
    rating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    ratingCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    soldCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true },
);

productSchema.path('compareAtPrice').validate(function validateCompareAt(value) {
  if (value === null || value === undefined) return true;
  return value >= this.price;
}, 'Compare-at price must be greater than or equal to the price.');

// Validate subcategory against SUBCATEGORIES when the category defines any.
// Allow older callers and seed scripts to assign plain URL strings; they are
// stored in the canonical object shape with an empty public ID.
productSchema.path('images').set(function normalizeAssignedImages(value) {
  if (!Array.isArray(value)) return value;
  return value.map((image) =>
    typeof image === 'string' ? { url: image, public_id: '' } : image,
  );
});

productSchema.path('subcategory').validate(function validateSubcategory(value) {
  if (!value || !value.trim()) return true;
  if (!SUBCATEGORIES[this.category]) return true;
  return SUBCATEGORIES[this.category].includes(value.trim());
}, 'Please choose a valid subcategory for this category.');

// SKU must be unique among products that actually define one. The partial
// index ignores products without a SKU (empty string), so legacy products are
// unaffected.
productSchema.index(
  { sku: 1 },
  { unique: true, partialFilterExpression: { sku: { $gt: '' } } },
);

// Hydrate legacy documents whose `images` field holds plain URL strings into
// the canonical { url, public_id } object shape. Nothing is written back
// until the product is actually saved.
productSchema.pre('init', function normalizeLegacyImages(doc) {
  if (!Array.isArray(doc.images)) return;
  const legacyIds = Array.isArray(doc.imagePublicIds) ? doc.imagePublicIds : [];
  doc.images = doc.images.map((image, index) => {
    if (typeof image === 'string') {
      return { url: image, public_id: legacyIds[index] ?? '' };
    }
    if (image && typeof image === 'object') {
      return {
        url: imageUrl(image),
        public_id: image.public_id ?? image.publicId ?? legacyIds[index] ?? '',
      };
    }
    return image;
  });
});

// Keep the legacy parallel field aligned for older readers, and derive the
// primary image URL from the canonical object array.
productSchema.pre('save', function preSave() {
  if (Array.isArray(this.images)) {
    this.imagePublicIds = this.images.map((image) =>
      typeof image === 'string' ? '' : image?.public_id ?? '',
    );
    if (!this.primaryImage && this.images.length > 0) {
      this.primaryImage = imageUrl(this.images[0]);
    }
  }
});

const Product = mongoose.model('Product', productSchema);

export default Product;
