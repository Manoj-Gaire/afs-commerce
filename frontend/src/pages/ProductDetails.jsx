import { useCallback, useEffect, useMemo, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Heart,
  ImageOff,
  Maximize2,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
  X,
} from 'lucide-react'
import { cn } from '../lib/cn'
import { formatPrice } from '../lib/format'
import Button from '../components/ui/Button'
import Container from '../components/ui/Container'
import SectionHeading from '../components/ui/SectionHeading'
import ProductGrid from '../components/ProductGrid'
import ProductCard from '../components/product/ProductCard'
import LoadingSpinner from '../components/ui/LoadingSpinner'
import ErrorMessage from '../components/ui/ErrorMessage'
import { useCart } from '../context/CartContext'
import { useWishlist } from '../context/WishlistContext'
import { getProductById, getProducts } from '../services/productService'

// Fallback shown when a stored image URL is missing or fails to load.
const FALLBACK_IMAGE =
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="750"><rect width="100%" height="100%" fill="#efe8dc"/><text x="50%" y="52%" fill="#746b60" font-family="Georgia,serif" font-size="20" text-anchor="middle">Image unavailable</text></svg>',
  )

export default function ProductDetails() {
  const { id } = useParams()
  const { addItem } = useCart()
  const { toggleItem, isInWishlist } = useWishlist()

  const [product, setProduct] = useState(null)
  const [related, setRelated] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notFound, setNotFound] = useState(false)
  const [quantity, setQuantity] = useState(1)
  const [added, setAdded] = useState(false)
  const [selectedSize, setSelectedSize] = useState('')
  const [selectedColor, setSelectedColor] = useState('')
  const [activeImage, setActiveImage] = useState(0)
  // Gallery state: images that failed to load and the lightbox state.
  const [brokenImages, setBrokenImages] = useState({})
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [lightboxIndex, setLightboxIndex] = useState(0)

  const loadProduct = useCallback(async () => {
    setLoading(true)
    setError('')
    setNotFound(false)
    try {
      const data = await getProductById(id)
      if (!data) {
        setNotFound(true)
        setProduct(null)
        return
      }
      setProduct(data)
      // Start on the primary image (falls back to the first image).
      const primary = typeof data.primaryImage === 'string' ? data.primaryImage : null
      const initialImages = Array.isArray(data.images) ? data.images : []
      const primaryIndex = primary && initialImages.includes(primary) ? initialImages.indexOf(primary) : 0
      setActiveImage(Math.max(0, primaryIndex))
      setQuantity(1)
      if (data.categoryKey) {
        const relatedProducts = await getProducts({
          category: data.categoryKey,
          limit: 4,
        }).catch(() => [])
        setRelated(relatedProducts.filter((item) => item.id !== data.id).slice(0, 4))
      } else {
        setRelated([])
      }
    } catch (loadError) {
      if (loadError?.status === 404 || loadError?.status === 400) {
        setNotFound(true)
      } else {
        setError(loadError?.message || 'Unable to load this product right now.')
      }
      setProduct(null)
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    loadProduct()
  }, [loadProduct])

  useEffect(() => {
    if (!added) return undefined
    const timer = setTimeout(() => setAdded(false), 2000)
    return () => clearTimeout(timer)
  }, [added])

  // Gallery image list: `normalizeProduct` exposes Cloudinary URLs from the
  // stored { url, public_id } objects, with the primary image first.
  const imageList = useMemo(() => {
    if (!product) return []
    const list = []
    for (const src of Array.isArray(product.images) ? product.images : []) {
      if (typeof src === 'string' && src.trim() && !list.includes(src)) list.push(src)
    }
    const primary = typeof product.primaryImage === 'string' ? product.primaryImage : ''
    if (primary && !list.includes(primary)) list.unshift(primary)
    return list
  }, [product])

  // Broken image URLs fall back to a placeholder instead of a broken
  // request in the console.
  const imageSrc = (src) => (brokenImages[src] ? FALLBACK_IMAGE : src)
  const handleImageError = (src) => {
    if (src && !brokenImages[src]) setBrokenImages((prev) => ({ ...prev, [src]: true }))
  }

  const currentImage = imageList[activeImage] ?? null
  const lightboxSrc = imageList[lightboxIndex] ?? imageList[0] ?? null

  // Open the lightbox at the given index (defaults to the active image).
  const openLightbox = useCallback((index) => {
    setLightboxIndex(index ?? activeImage)
    setLightboxOpen(true)
  }, [activeImage])

  // Keyboard navigation inside the lightbox: Escape closes,
  // ArrowLeft/ArrowRight move between images.
  useEffect(() => {
    if (!lightboxOpen) return undefined
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setLightboxOpen(false)
      } else if (event.key === 'ArrowLeft') {
        setLightboxIndex((index) => Math.max(0, index - 1))
      } else if (event.key === 'ArrowRight') {
        setLightboxIndex((index) => Math.min(imageList.length - 1, index + 1))
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [lightboxOpen, imageList.length])

  if (loading) {
    return (
      <Container className="flex justify-center py-24">
        <LoadingSpinner showLabel label="Loading product…" />
      </Container>
    )
  }

  if (notFound) {
    return (
      <Container className="flex flex-col items-center py-24 text-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-2xl border border-line bg-paper text-muted shadow-soft">
          <ImageOff className="h-7 w-7" aria-hidden="true" />
        </span>
        <h1 className="mt-6 font-display text-3xl tracking-tight text-ink">Product Not Found</h1>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-muted">
          The product you are looking for does not exist or has been removed.
        </p>
        <Button as={Link} to="/shop" variant="secondary" className="mt-7">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Shop
        </Button>
      </Container>
    )
  }

  if (error || !product) {
    return (
      <Container className="py-16">
        <ErrorMessage
          title="Product unavailable"
          message={error || 'Unable to load this product right now.'}
          onRetry={loadProduct}
        />
      </Container>
    )
  }

  const isWishlisted = isInWishlist(product.id)
  const hasDiscount = product.compareAtPrice && product.compareAtPrice > product.price
  const discountPercent = hasDiscount
    ? Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100)
    : 0
  const maxQuantity = product.inStock ? product.stock : 1

  const handleAddToCart = () => {
    addItem(product, quantity, selectedSize, selectedColor)
    setAdded(true)
  }

  return (
    <div className="bg-canvas">
      <Container className="py-8 sm:py-12">
        <nav aria-label="Breadcrumb" className="mb-7 flex flex-wrap items-center gap-2 text-xs text-muted">
          <Link to="/" className="transition-colors hover:text-ink">
            Home
          </Link>
          <span aria-hidden="true">/</span>
          <Link to="/shop" className="transition-colors hover:text-ink">
            Shop
          </Link>
          {product.category ? (
            <>
              <span aria-hidden="true">/</span>
              <Link
                to={`/shop?category=${product.categoryKey}`}
                className="transition-colors hover:text-ink"
              >
                {product.category}
              </Link>
            </>
          ) : null}
          <span aria-hidden="true">/</span>
          <span className="truncate text-ink/70">{product.name}</span>
        </nav>

        <div className="grid gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14">
          <div>
            <div className="overflow-hidden rounded-[1.75rem] border border-line bg-paper shadow-card">
              {currentImage ? (
                <div className="group relative aspect-[4/5] w-full bg-sand/40">
                  <img
                    src={imageSrc(currentImage)}
                    alt={`${product.name} main image`}
                    onError={() => handleImageError(currentImage)}
                    className={cn(
                      'h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06]',
                      !product.inStock && 'opacity-60 saturate-50',
                    )}
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-ink/20 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                  />
                  <button
                    type="button"
                    onClick={() => openLightbox(activeImage)}
                    aria-label="Open full-screen image preview"
                    title="Preview"
                    className="absolute right-4 top-4 inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/30 bg-ink/60 text-white backdrop-blur transition-colors hover:bg-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze/70"
                  >
                    <Maximize2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                  {!product.inStock ? (
                    <span className="absolute left-4 top-4 rounded-full bg-paper/95 px-3 py-1 text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-ink/70 shadow-sm backdrop-blur">
                      Sold out
                    </span>
                  ) : hasDiscount ? (
                    <span className="absolute left-4 top-4 rounded-full bg-bronze px-3 py-1 text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-white shadow-sm">
                      Save {discountPercent}%
                    </span>
                  ) : null}
                </div>
              ) : (
                <div className="flex aspect-[4/5] w-full flex-col items-center justify-center gap-3 bg-sand/40 text-sm text-muted">
                  <ImageOff className="h-8 w-8" aria-hidden="true" />
                  No image available
                </div>
              )}
            </div>
            {imageList.length > 1 ? (
              <div className="mt-4 flex gap-3 overflow-x-auto pb-1">
                {imageList.map((src, index) => (
                  <button
                    key={`${src}-${index}`}
                    type="button"
                    onClick={() => setActiveImage(index)}
                    aria-label={`View image ${index + 1} of ${product.name}`}
                    aria-pressed={index === activeImage}
                    className={cn(
                      'h-20 w-16 shrink-0 overflow-hidden rounded-xl border-2 bg-paper transition-all sm:h-24 sm:w-20',
                      index === activeImage
                        ? 'border-bronze shadow-[0_8px_20px_-12px_rgba(176,133,76,0.9)]'
                        : 'border-line opacity-75 hover:border-line-strong hover:opacity-100',
                    )}
                  >
                    <img
                      src={imageSrc(src)}
                      alt=""
                      onError={() => handleImageError(src)}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <div className="lg:sticky lg:top-28 lg:self-start">
            <div className="rounded-[1.75rem] border border-line bg-paper p-6 shadow-card sm:p-8">
              <div className="flex flex-wrap items-center gap-2">
                {product.category ? (
                  <span className="eyebrow">{product.category}</span>
                ) : null}
                {product.brand ? (
                  <span className="rounded-full border border-line bg-cream px-2.5 py-1 text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-muted">
                    {product.brand}
                  </span>
                ) : null}
              </div>

              <h1 className="mt-4 font-display text-3xl leading-[1.08] tracking-[-0.02em] text-ink sm:text-[2.6rem]">
                {product.name}
              </h1>

              {product.rating ? (
                <span className="mt-3 flex items-center gap-1.5 text-sm text-muted">
                  <Star className="h-4 w-4 fill-bronze text-bronze" aria-hidden="true" />
                  <span className="font-semibold text-ink">{Number(product.rating).toFixed(1)}</span>
                  {product.ratingCount ? <span>({product.ratingCount} reviews)</span> : null}
                </span>
              ) : null}

              <div className="mt-5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="font-display text-4xl font-semibold tracking-tight text-ink">
                  {formatPrice(product.price, 'NPR')}
                </span>
                {hasDiscount ? (
                  <>
                    <span className="text-lg text-muted/80 line-through">
                      {formatPrice(product.compareAtPrice, 'NPR')}
                    </span>
                    <span className="rounded-full bg-bronze-soft px-2.5 py-1 text-[0.64rem] font-semibold uppercase tracking-[0.14em] text-bronze-dark">
                      Save {discountPercent}%
                    </span>
                  </>
                ) : null}
              </div>

              <p
                className={cn(
                  'mt-3 inline-flex items-center gap-2 text-sm font-medium',
                  !product.inStock
                    ? 'text-red-600'
                    : product.stock <= 5
                      ? 'text-amber-700'
                      : 'text-emerald-700',
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'h-2 w-2 rounded-full',
                    !product.inStock
                      ? 'bg-red-500'
                      : product.stock <= 5
                        ? 'bg-amber-500'
                        : 'bg-emerald-500',
                  )}
                />
                {!product.inStock
                  ? 'Out of stock'
                  : product.stock <= 5
                    ? `Only ${product.stock} left in stock`
                    : 'In stock and ready to ship'}
              </p>

              {(product.sizes?.length > 0 || product.colors?.length > 0) && (
                <div className="mt-6 space-y-5 border-t border-line pt-6">
                  {product.sizes?.length > 0 && (
                    <div>
                      <p className="mb-2.5 text-[0.66rem] font-semibold uppercase tracking-[0.18em] text-ink/55">
                        Size{selectedSize ? <span className="ml-2 normal-case tracking-normal text-ink">— {selectedSize}</span> : null}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {product.sizes.map((size) => (
                          <button
                            key={size}
                            type="button"
                            onClick={() => setSelectedSize(size)}
                            aria-pressed={selectedSize === size}
                            className={cn(
                              'flex h-10 min-w-10 items-center justify-center rounded-full border px-3 text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze/60',
                              selectedSize === size
                                ? 'border-ink bg-ink text-white shadow-[0_8px_18px_-10px_rgba(22,19,15,0.8)]'
                                : 'border-line bg-paper text-ink/80 hover:border-ink/50 hover:bg-ink/[0.04]',
                            )}
                          >
                            {size}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {product.colors?.length > 0 && (
                    <div>
                      <p className="mb-2.5 text-[0.66rem] font-semibold uppercase tracking-[0.18em] text-ink/55">
                        Colour{selectedColor ? <span className="ml-2 normal-case tracking-normal text-ink">— {selectedColor}</span> : null}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {product.colors.map((color) => (
                          <button
                            key={color}
                            type="button"
                            onClick={() => setSelectedColor(color)}
                            aria-pressed={selectedColor === color}
                            className={cn(
                              'flex h-10 min-w-10 items-center justify-center rounded-full border px-3 text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze/60',
                              selectedColor === color
                                ? 'border-ink bg-ink text-white shadow-[0_8px_18px_-10px_rgba(22,19,15,0.8)]'
                                : 'border-line bg-paper text-ink/80 hover:border-ink/50 hover:bg-ink/[0.04]',
                            )}
                          >
                            {color}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="mt-6 border-t border-line pt-6">
                <p className="mb-2.5 text-[0.66rem] font-semibold uppercase tracking-[0.18em] text-ink/55">
                  Quantity
                </p>
                <div className="flex flex-wrap items-center gap-4">
                  <div className="inline-flex items-center gap-1 rounded-full border border-line bg-paper p-1">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      disabled={quantity <= 1 || !product.inStock}
                      aria-label="Decrease quantity"
                      className="flex h-9 w-9 items-center justify-center rounded-full text-ink transition-colors hover:bg-ink/5 disabled:pointer-events-none disabled:opacity-40"
                    >
                      <Minus className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <span className="min-w-8 text-center text-sm font-semibold text-ink" aria-live="polite">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(maxQuantity, q + 1))}
                      disabled={!product.inStock || quantity >= product.stock}
                      aria-label="Increase quantity"
                      className="flex h-9 w-9 items-center justify-center rounded-full text-ink transition-colors hover:bg-ink/5 disabled:pointer-events-none disabled:opacity-40"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                  <span className="text-sm text-muted">
                    Subtotal:{' '}
                    <span className="font-semibold text-ink">
                      {formatPrice(product.price * quantity, 'NPR')}
                    </span>
                  </span>
                </div>
              </div>

              <div className="mt-6 space-y-3">
                <Button
                  onClick={handleAddToCart}
                  size="lg"
                  fullWidth
                  disabled={!product.inStock || added}
                  className={cn(added && 'bg-emerald-700 hover:bg-emerald-700')}
                >
                  {added ? (
                    <>
                      <Check className="h-5 w-5" aria-hidden="true" />
                      Added to Cart
                    </>
                  ) : (
                    <>
                      <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                      {product.inStock ? 'Add to Cart' : 'Out of Stock'}
                      {product.inStock ? ` — ${formatPrice(product.price * quantity, 'NPR')}` : ''}
                    </>
                  )}
                </Button>
                <button
                  type="button"
                  onClick={() => toggleItem(product)}
                  aria-pressed={isWishlisted}
                  className={cn(
                    'flex h-12 w-full items-center justify-center gap-2 rounded-full border bg-paper px-4 text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze/60',
                    isWishlisted
                      ? 'border-bronze bg-bronze-soft/50 text-bronze-dark'
                      : 'border-line-strong text-ink hover:border-bronze hover:bg-bronze-soft/40 hover:text-bronze-dark',
                  )}
                >
                  <Heart
                    className="h-4 w-4"
                    fill={isWishlisted ? 'currentColor' : 'none'}
                    aria-hidden="true"
                  />
                  {isWishlisted ? 'Remove from Wishlist' : 'Add to Wishlist'}
                </button>
              </div>

              <dl className="mt-6 grid grid-cols-2 gap-3 border-t border-line pt-6 text-sm">
                <div className="flex items-start gap-2.5">
                  <Truck className="mt-0.5 h-4 w-4 shrink-0 text-bronze-dark" aria-hidden="true" />
                  <div>
                    <dt className="text-[0.64rem] font-semibold uppercase tracking-[0.16em] text-muted">
                      Delivery
                    </dt>
                    <dd className="mt-0.5 text-xs leading-relaxed text-ink/75">
                      {product.price * quantity >= 5000 ? 'Free' : 'NPR 150 (free over NPR 5,000)'}
                    </dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-bronze-dark" aria-hidden="true" />
                  <div>
                    <dt className="text-[0.64rem] font-semibold uppercase tracking-[0.16em] text-muted">
                      Payment
                    </dt>
                    <dd className="mt-0.5 text-xs leading-relaxed text-ink/75">Cash on delivery</dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-bronze-dark" aria-hidden="true" />
                  <div>
                    <dt className="text-[0.64rem] font-semibold uppercase tracking-[0.16em] text-muted">
                      Returns
                    </dt>
                    <dd className="mt-0.5 text-xs leading-relaxed text-ink/75">7-day easy returns</dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Star className="mt-0.5 h-4 w-4 shrink-0 text-bronze-dark" aria-hidden="true" />
                  <div>
                    <dt className="text-[0.64rem] font-semibold uppercase tracking-[0.16em] text-muted">
                      Category
                    </dt>
                    <dd className="mt-0.5 text-xs leading-relaxed text-ink/75">{product.category || '—'}</dd>
                  </div>
                </div>
              </dl>
            </div>

            <div className="mt-5 rounded-[1.75rem] border border-line bg-paper p-6 shadow-soft sm:p-7">
              <h2 className="eyebrow">Description</h2>
              <p className="mt-3 text-sm leading-relaxed text-ink/70">
                {product.description || 'No description provided for this product yet.'}
              </p>
              {(product.sizes?.length > 0 || product.colors?.length > 0) ? (
                <div className="mt-4 flex flex-wrap gap-2">
                  {product.sizes?.length > 0 ? (
                    <span className="rounded-full bg-cream px-3 py-1 text-xs text-ink/70">
                      Sizes: {product.sizes.join(', ')}
                    </span>
                  ) : null}
                  {product.colors?.length > 0 ? (
                    <span className="rounded-full bg-cream px-3 py-1 text-xs text-ink/70">
                      Colors: {product.colors.join(', ')}
                    </span>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        </div>

        {lightboxOpen && imageList.length > 0 && lightboxSrc ? (
          <div
            className="fixed inset-0 z-[80] flex items-center justify-center bg-ink/90 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-label={`Image preview for ${product.name}`}
            onClick={() => setLightboxOpen(false)}
          >
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              aria-label="Close image preview"
              className="absolute right-5 top-5 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze-light"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Previous image"
              onClick={(event) => {
                event.stopPropagation()
                setLightboxIndex((index) => Math.max(0, index - 1))
              }}
              disabled={lightboxIndex <= 0}
              className="absolute left-3 top-1/2 z-10 inline-flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white transition-colors hover:bg-white/20 disabled:pointer-events-none disabled:opacity-30 sm:left-6"
            >
              <ChevronLeft className="h-6 w-6" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Next image"
              onClick={(event) => {
                event.stopPropagation()
                setLightboxIndex((index) => Math.min(imageList.length - 1, index + 1))
              }}
              disabled={lightboxIndex >= imageList.length - 1}
              className="absolute right-3 top-1/2 z-10 inline-flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white transition-colors hover:bg-white/20 disabled:pointer-events-none disabled:opacity-30 sm:right-6"
            >
              <ChevronRight className="h-6 w-6" aria-hidden="true" />
            </button>
            <div className="max-h-[82vh] max-w-[92vw]" onClick={(event) => event.stopPropagation()}>
              <img
                src={imageSrc(lightboxSrc)}
                alt=""
                onError={() => handleImageError(lightboxSrc)}
                className="max-h-[82vh] max-w-[92vw] rounded-2xl object-contain shadow-lift"
              />
            </div>
            <span className="absolute bottom-6 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-white/85">
              {`${(lightboxIndex >= 0 ? lightboxIndex : 0) + 1} / ${imageList.length}`}
            </span>
          </div>
        ) : null}

        {related.length > 0 ? (
          <div className="mt-20 border-t border-line pt-14">
            <SectionHeading
              eyebrow="You May Also Like"
              title="Related Products"
              description="More pieces from the same collection."
            />
            <ProductGrid className="mt-10">
              {related.map((item) => (
                <ProductCard key={item.id} product={item} />
              ))}
            </ProductGrid>
          </div>
        ) : null}
      </Container>
    </div>
  )
}
