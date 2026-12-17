import { useCallback, useEffect, useMemo, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ArrowLeft, Check, Heart, Maximize2, ShoppingBag, Star, X, ChevronLeft, ChevronRight } from 'lucide-react'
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
    '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="750"><rect width="100%" height="100%" fill="#f1f5f9"/><text x="50%" y="52%" fill="#94a3b8" font-family="sans-serif" font-size="18" text-anchor="middle">Image unavailable</text></svg>',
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
        <h1 className="mb-2 font-display text-2xl text-ink">Product Not Found</h1>
        <p className="text-muted">The product you are looking for does not exist or has been removed.</p>
        <Link
          to="/shop"
          className="mt-6 inline-flex items-center gap-2 font-medium text-bronze hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Shop
        </Link>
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

  const handleAddToCart = () => {
    addItem(product, quantity, selectedSize, selectedColor)
    setAdded(true)
  }

  return (
    <Container className="py-8 sm:py-12">
      <Link
        to="/shop"
        className="mb-8 inline-flex items-center gap-1.5 text-sm text-ink/70 transition-colors hover:text-bronze"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to Shop
      </Link>

      <div className="grid gap-10 lg:grid-cols-2">
        <div>
          <div className="overflow-hidden rounded-xl border border-line bg-paper">
            {currentImage ? (
              <div className="group relative aspect-[4/5] w-full bg-canvas">
                <img
                  src={imageSrc(currentImage)}
                  alt={`${product.name} main image`}
                  onError={() => handleImageError(currentImage)}
                  className={cn(
                    'h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-110',
                    !product.inStock && 'opacity-60 saturate-50',
                  )}
                />
                <button
                  type="button"
                  onClick={() => openLightbox(activeImage)}
                  aria-label="Open full-screen image preview"
                  title="Preview"
                  className="absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-black/60 text-white transition-colors hover:bg-black/80"
                >
                  <Maximize2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <div className="flex aspect-[4/5] w-full items-center justify-center bg-canvas text-sm text-muted">
                No image available
              </div>
            )}
          </div>
          {imageList.length > 0 ? (
            <div className="mt-3 flex gap-3 overflow-x-auto pb-1">
              {imageList.map((src, index) => (
                <button
                  key={`${src}-${index}`}
                  type="button"
                  onClick={() => setActiveImage(index)}
                  aria-label={`View image ${index + 1} of ${product.name}`}
                  aria-pressed={index === activeImage}
                  className={cn(
                    'h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 transition-colors sm:h-20 sm:w-20',
                    index === activeImage ? 'border-bronze' : 'border-line hover:border-line-strong',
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

        <div className="space-y-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-bronze">
              {product.category}
            </p>
            <h1 className="mb-2 mt-1 font-display text-3xl tracking-tight text-ink sm:text-4xl">
              {product.name}
            </h1>
            {product.rating ? (
              <span className="flex items-center gap-1 text-sm text-muted">
                <Star className="h-4 w-4 fill-bronze text-bronze" aria-hidden="true" />
                {Number(product.rating).toFixed(1)}
                {product.ratingCount ? <span>({product.ratingCount} reviews)</span> : null}
              </span>
            ) : null}
            <div className="mt-3 flex items-baseline gap-3">
              <span className="font-display text-3xl font-bold text-ink">
                {formatPrice(product.price, 'NPR')}
              </span>
              {hasDiscount ? (
                <>
                  <span className="text-lg text-muted line-through">
                    {formatPrice(product.compareAtPrice, 'NPR')}
                  </span>
                  <span className="rounded-full bg-bronze px-2.5 py-1 text-[0.68rem] font-semibold uppercase tracking-wider text-white">
                    Save {Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100)}%
                  </span>
                </>
              ) : null}
            </div>
            <p
              className={cn(
                'mt-2 text-sm font-medium',
                !product.inStock
                  ? 'text-red-600'
                  : product.stock <= 5
                    ? 'text-amber-700'
                    : 'text-emerald-700',
              )}
            >
              {!product.inStock
                ? 'Out of stock'
                : product.stock <= 5
                  ? `Only ${product.stock} left in stock`
                  : 'In stock and ready to ship'}
            </p>
          </div>

          <div>
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-ink/70">
              Quantity
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                disabled={quantity <= 1 || !product.inStock}
                aria-label="Decrease quantity"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-paper text-ink transition-colors hover:bg-ink/5 disabled:pointer-events-none disabled:opacity-50"
              >
                -
              </button>
              <span className="w-10 text-center font-medium text-ink" aria-live="polite">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() =>
                  setQuantity((q) => Math.min(product.inStock ? product.stock : 1, q + 1))
                }
                disabled={!product.inStock || quantity >= product.stock}
                aria-label="Increase quantity"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-paper text-ink transition-colors hover:bg-ink/5 disabled:pointer-events-none disabled:opacity-50"
              >
                +
              </button>
              <span className="text-sm text-muted">
                Subtotal: {formatPrice(product.price * quantity, 'NPR')}
              </span>
            </div>
          </div>

          {(product.sizes?.length > 0 || product.colors?.length > 0) && (
            <div className="space-y-3 border-t border-line pt-6">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink/70">Select options</p>
              {product.sizes?.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {product.sizes.map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setSelectedSize(size)}
                      aria-pressed={selectedSize === size}
                      className={cn(
                        'flex h-9 w-9 items-center justify-center rounded-full border text-xs font-medium transition-colors',
                        selectedSize === size
                          ? 'bg-ink border-ink text-white'
                          : 'border-line bg-paper text-ink/80 hover:border-ink/60 hover:bg-ink/5',
                      )}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              )}
              {product.colors?.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {product.colors.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setSelectedColor(color)}
                      aria-pressed={selectedColor === color}
                      className={cn(
                        'flex h-9 w-9 items-center justify-center rounded-full border text-xs font-medium transition-colors',
                        selectedColor === color
                          ? 'bg-ink border-ink text-white'
                          : 'border-line bg-paper text-ink/80 hover:border-ink/60 hover:bg-ink/5',
                      )}
                    >
                      {color}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          <div className="space-y-3 border-t border-line pt-6">
            <Button
              onClick={handleAddToCart}
              size="lg"
              fullWidth
              disabled={!product.inStock || added}
            >
              {added ? (
                <>
                  <Check className="h-5 w-5 text-emerald-400" aria-hidden="true" />
                  Added to Cart
                </>
              ) : (
                <>
                  <ShoppingBag className="h-5 w-5" aria-hidden="true" />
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
                'flex w-full items-center justify-center gap-2 rounded-xl border bg-paper px-4 py-3 text-sm font-medium text-ink transition-colors hover:bg-ink/5',
                isWishlisted ? 'border-bronze text-bronze-dark' : 'border-line',
              )}
            >
              <Heart className="h-4 w-4" fill={isWishlisted ? 'currentColor' : 'none'} />
              {isWishlisted ? 'Remove from Wishlist' : 'Add to Wishlist'}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 border-t border-line pt-6 text-sm text-muted">
            <p>
              <span className="font-semibold text-ink">Category:</span> {product.category}
            </p>
            <p>
              <span className="font-semibold text-ink">Delivery:</span>{' '}
              {product.price * quantity >= 5000 ? 'Free' : 'NPR 150 (free over NPR 5,000)'}
            </p>
            <p>
              <span className="font-semibold text-ink">Payment:</span> Cash on delivery
            </p>
            <p>
              <span className="font-semibold text-ink">Returns:</span> 7-day easy returns
            </p>
          </div>

          <div className="border-t border-line pt-6">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-ink/70">
              Description
            </h2>
            <p className="text-sm leading-relaxed text-muted">
              {product.description || 'No description provided for this product yet.'}
            </p>
            {(product.sizes?.length > 0 || product.colors?.length > 0) ? (
              <div className="mt-4 flex flex-wrap gap-2">
                {product.sizes?.length > 0 ? (
                  <span className="rounded-full bg-canvas px-3 py-1 text-xs text-ink/70">
                    Sizes: {product.sizes.join(', ')}
                  </span>
                ) : null}
                {product.colors?.length > 0 ? (
                  <span className="rounded-full bg-canvas px-3 py-1 text-xs text-ink/70">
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Image preview for ${product.name}`}
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="Close image preview"
            className="absolute right-5 top-5 inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
          >
            <X className="h-6 w-6" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Previous image"
            onClick={(event) => {
              event.stopPropagation()
              setLightboxIndex((index) => Math.max(0, index - 1))
            }}
            disabled={lightboxIndex <= 0}
            className="absolute left-4 top-1/2 inline-flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 disabled:pointer-events-none disabled:opacity-40"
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
            className="absolute right-16 top-1/2 inline-flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 disabled:pointer-events-none disabled:opacity-40"
          >
            <ChevronRight className="h-6 w-6" aria-hidden="true" />
          </button>
          <div className="max-h-[80vh] max-w-[92vw]" onClick={(event) => event.stopPropagation()}>
            <img
              src={imageSrc(lightboxSrc)}
              alt=""
              onError={() => handleImageError(lightboxSrc)}
              className="max-h-[80vh] max-w-[92vw] rounded-lg object-contain"
            />
          </div>
          <span className="absolute bottom-6 text-sm text-white/80">
            {`${(lightboxIndex >= 0 ? lightboxIndex : 0) + 1} / ${imageList.length}`}
          </span>
        </div>
      ) : null}

      {related.length > 0 ? (
        <div className="mt-16">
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
  )
}
