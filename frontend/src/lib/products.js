// Presentation metadata for product categories.
// Product records themselves come from the backend API
// (GET /api/products) — see src/services/productService.js.

export const CATEGORIES = [
  {
    key: 'men',
    label: "Men's Fashion",
    image:
      'https://images.unsplash.com/photo-1520975664588-4d75a77305c2?w=800&h=1000&fit=crop',
  },
  {
    key: 'women',
    label: "Women's Fashion",
    image:
      'https://images.unsplash.com/photo-1483985988355-763728e1935b?w=800&h=1000&fit=crop',
  },
  {
    key: 'shoes',
    label: 'Shoes & Sneakers',
    image:
      'https://images.unsplash.com/photo-1543163521-1bf539c55dd2?w=800&h=1000&fit=crop',
  },
  {
    key: 'bags',
    label: 'Bags & Accessories',
    image:
      'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&h=1000&fit=crop',
  },
  {
    key: 'accessories',
    label: 'Accessories',
    image:
      'https://images.unsplash.com/photo-1572624142315-b466dd45c6f1?w=800&h=1000&fit=crop',
  },
  {
    key: 'watches',
    label: 'Watches',
    image:
      'https://images.unsplash.com/photo-1524592094714-0f0654e20314?w=800&h=1000&fit=crop',
  },
  {
    key: 'electronics',
    label: 'Electronics',
    image:
      'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&h=1000&fit=crop',
  },
  {
    key: 'beauty',
    label: 'Beauty & Lifestyle',
    image:
      'https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=800&h=1000&fit=crop',
  },
];

export const CATEGORY_KEYS = CATEGORIES.map((category) => category.key);

// Subcategories per top-level category (mirrors the backend schema).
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

const CATEGORY_ALIASES = {
  men: 'men',
  mens: 'men',
  "men's fashion": 'men',
  'mens fashion': 'men',
  women: 'women',
  womens: 'women',
  "women's fashion": 'women',
  'womens fashion': 'women',
  shoes: 'shoes',
  'shoes & sneakers': 'shoes',
  sneakers: 'shoes',
  bags: 'bags',
  'bags & accessories': 'bags',
  accessories: 'accessories',
  watches: 'watches',
  watch: 'watches',
  electronics: 'electronics',
  beauty: 'beauty',
  'beauty & lifestyle': 'beauty',
  lifestyle: 'beauty',
};

/** Resolve a category key or label ("Men's Fashion", "lifestyle") to a key. */
export function normalizeCategoryKey(value) {
  if (typeof value !== 'string') return null;
  return CATEGORY_ALIASES[value.trim().toLowerCase()] ?? null;
}

export function categoryLabel(key) {
  const normalized = normalizeCategoryKey(key) ?? key;
  return CATEGORIES.find((category) => category.key === normalized)?.label ?? String(key ?? '');
}

const ABSOLUTE_OR_UPLOADS = /^(https?:\/\/|\/uploads\/)/i;

// Backend stores images as { url, public_id }. Older products store plain URL
// strings, so the storefront accepts both and exposes only URLs to components.
function productImageUrl(image) {
  if (typeof image === 'string') return image
  if (image && typeof image === 'object') {
    if (typeof image.url === 'string') return image.url
    if (typeof image.secure_url === 'string') return image.secure_url
  }
  return ''
}

/**
 * Convert a raw API product into the shape used across the storefront.
 * `category` is the display label, `categoryKey` the canonical API key.
 */
export function normalizeProduct(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = raw._id ?? raw.id;
  if (!id) return null;

  const images = Array.isArray(raw.images)
    ? raw.images
        .map(productImageUrl)
        .filter((src) => ABSOLUTE_OR_UPLOADS.test(src))
    : [];
  const legacyImage =
    typeof raw.image === 'string' && ABSOLUTE_OR_UPLOADS.test(raw.image) ? raw.image : null;
  const storedImages = images.length > 0 ? images : legacyImage ? [legacyImage] : [];

  // Put the primary image first for cards/galleries, while keeping every
  // stored URL intact so the admin edit form can send the kept list back.
  const primaryCandidate =
    typeof raw.primaryImage === 'string' && storedImages.includes(raw.primaryImage)
      ? raw.primaryImage
      : null;
  const allImages = primaryCandidate
    ? [primaryCandidate, ...storedImages.filter((src) => src !== primaryCandidate)]
    : storedImages;

  const price = Number(raw.price) || 0;
  const compareAtPrice =
    raw.compareAtPrice === null || raw.compareAtPrice === undefined
      ? null
      : Number(raw.compareAtPrice) || null;
  const stock = Number.isFinite(Number(raw.stock)) ? Math.max(0, Math.trunc(Number(raw.stock))) : 0;
  const categoryKey = normalizeCategoryKey(raw.category) ?? raw.category ?? '';
  const subcategory = typeof raw.subcategory === 'string' ? raw.subcategory.trim() : '';
  const sizes = Array.isArray(raw.sizes) ? raw.sizes.filter((s) => typeof s === 'string') : [];
  const colors = Array.isArray(raw.colors) ? raw.colors.filter((c) => typeof c === 'string') : [];

  return {
    id: String(id),
    _id: String(id),
    name: raw.name ?? '',
    title: raw.name ?? '',
    description: raw.description ?? '',
    category: categoryLabel(categoryKey),
    categoryKey,
    subcategory,
    brand: typeof raw.brand === 'string' ? raw.brand : '',
    sku: typeof raw.sku === 'string' ? raw.sku : '',
    sizes,
    colors,
    price,
    compareAtPrice: compareAtPrice && compareAtPrice > price ? compareAtPrice : null,
    stock,
    inStock: stock > 0,
    images: allImages,
    image: allImages[0] ?? null,
    primaryImage: primaryCandidate ?? allImages[0] ?? null,
    tags: Array.isArray(raw.tags) ? raw.tags.filter((t) => typeof t === 'string') : [],
    badge: raw.badge || null,
    rating: Number(raw.rating) || 0,
    ratingCount: Number(raw.ratingCount) || 0,
    soldCount: Number(raw.soldCount) || 0,
    isActive: raw.isActive !== false,
    isFeatured: Boolean(raw.isFeatured),
    createdAt: raw.createdAt ?? null,
    updatedAt: raw.updatedAt ?? null,
  };
}

export function normalizeProducts(list) {
  if (!Array.isArray(list)) return [];
  return list.map(normalizeProduct).filter(Boolean);
}
