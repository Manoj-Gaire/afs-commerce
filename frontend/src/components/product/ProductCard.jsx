import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Heart, ImageOff, ShoppingBag, Star } from 'lucide-react'
import { cn } from '../../lib/cn'
import { formatPrice } from '../../lib/format'
import Button from '../ui/Button'
import { useCart } from '../../context/CartContext'
import { useWishlist } from '../../context/WishlistContext'

export default function ProductCard({ product = {}, currency = 'NPR', className }) {
  const { addItem } = useCart()
  const { toggleItem, isInWishlist } = useWishlist()
  const [imageFailed, setImageFailed] = useState(false)

  const name = product.name ?? product.title ?? ''
  const { image, price, compareAtPrice, category, rating, ratingCount } = product
  const stock = typeof product.stock === 'number' ? product.stock : null
  const inStock = product.inStock ?? (stock === null ? true : stock > 0)
  const hasDiscount =
    typeof compareAtPrice === 'number' && typeof price === 'number' && compareAtPrice > price
  const derivedBadge = product.badge ?? (hasDiscount ? 'Sale' : null)
  const isWishlisted = isInWishlist(product.id)
  const showImage = Boolean(image) && !imageFailed

  const handleAddToCart = (event) => {
    event.preventDefault()
    event.stopPropagation()
    addItem(product)
  }

  const handleWishlistToggle = (event) => {
    event.preventDefault()
    event.stopPropagation()
    toggleItem(product)
  }

  return (
    <article className={cn('group flex flex-col', className)}>
      <div className="relative overflow-hidden rounded-2xl border border-line bg-paper shadow-soft transition-all duration-300 group-hover:-translate-y-1 group-hover:border-line-strong group-hover:shadow-card">
        <Link
          to={`/product/${product.id}`}
          aria-label={name ? `View ${name}` : 'View product'}
          className="block aspect-[4/5] w-full overflow-hidden bg-sand/40"
        >
          {showImage ? (
            <img
              src={image}
              alt={name}
              loading="lazy"
              onError={() => setImageFailed(true)}
              className={cn(
                'h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06]',
                !inStock && 'opacity-60 saturate-50',
              )}
            />
          ) : (
            <span className="flex h-full w-full items-center justify-center bg-sand/50 text-muted">
              <ImageOff className="h-8 w-8" aria-hidden="true" />
            </span>
          )}
          <span
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-ink/25 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
          />
        </Link>

        <div className="absolute left-3 top-3 z-10 flex flex-col items-start gap-1.5">
          {derivedBadge ? (
            <span className="rounded-full bg-ink/90 px-2.5 py-1 text-[0.58rem] font-semibold uppercase tracking-[0.16em] text-white shadow-sm backdrop-blur">
              {derivedBadge}
            </span>
          ) : null}
          {hasDiscount ? (
            <span className="rounded-full bg-bronze px-2.5 py-1 text-[0.58rem] font-semibold uppercase tracking-[0.14em] text-white shadow-sm">
              -{Math.round(((compareAtPrice - price) / compareAtPrice) * 100)}%
            </span>
          ) : null}
        </div>

        <button
          type="button"
          onClick={handleWishlistToggle}
          className={cn(
            'absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full border shadow-sm backdrop-blur transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze/60',
            isWishlisted
              ? 'border-ink bg-ink text-white'
              : 'border-white/70 bg-paper/90 text-ink/75 hover:border-ink hover:bg-ink hover:text-white',
          )}
          aria-label={
            isWishlisted ? `Remove ${name} from wishlist` : `Add ${name} to wishlist`
          }
          aria-pressed={isWishlisted}
        >
          <Heart className="h-4 w-4" fill={isWishlisted ? 'currentColor' : 'none'} />
        </button>

        {!inStock ? (
          <span className="absolute bottom-3 left-3 z-10 rounded-full bg-paper/95 px-2.5 py-1 text-[0.6rem] font-semibold uppercase tracking-[0.14em] text-ink/70 shadow-sm backdrop-blur">
            Sold out
          </span>
        ) : null}
      </div>

      <div className="mt-4 flex flex-1 flex-col">
        <div className="flex items-center justify-between gap-2">
          {category ? (
            <span className="text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-muted">
              {category}
            </span>
          ) : (
            <span />
          )}
          {rating ? (
            <span className="inline-flex items-center gap-1 text-[0.68rem] font-medium text-muted">
              <Star className="h-3 w-3 fill-bronze text-bronze" aria-hidden="true" />
              {Number(rating).toFixed(1)}
              {ratingCount ? <span className="text-muted/70">({ratingCount})</span> : null}
            </span>
          ) : null}
        </div>

        <h3 className="mt-1.5 font-display text-[1.08rem] font-medium leading-snug tracking-tight text-ink">
          <Link to={`/product/${product.id}`} className="transition-colors hover:text-bronze-dark">
            {name}
          </Link>
        </h3>

        <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="text-[0.95rem] font-semibold text-ink">
            {formatPrice(price, currency)}
          </span>
          {hasDiscount ? (
            <span className="text-xs text-muted/80 line-through">
              {formatPrice(compareAtPrice, currency)}
            </span>
          ) : null}
        </div>

        <p
          className={cn(
            'mt-1.5 inline-flex items-center gap-1.5 text-[0.68rem] font-medium',
            !inStock
              ? 'text-red-600'
              : stock !== null && stock <= 5
                ? 'text-amber-700'
                : 'text-emerald-700',
          )}
        >
          <span
            aria-hidden="true"
            className={cn(
              'h-1.5 w-1.5 rounded-full',
              !inStock
                ? 'bg-red-500'
                : stock !== null && stock <= 5
                  ? 'bg-amber-500'
                  : 'bg-emerald-500',
            )}
          />
          {!inStock ? 'Out of stock' : stock !== null && stock <= 5 ? `Only ${stock} left` : 'In stock'}
        </p>

        <div className="mt-auto flex gap-2 pt-4">
          <Button
            size="sm"
            fullWidth
            onClick={handleAddToCart}
            disabled={!inStock}
            className="h-10 flex-1 tracking-[0.1em]"
          >
            <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
            {inStock ? 'Add to Cart' : 'Out of Stock'}
          </Button>
          <Link
            to={`/product/${product.id}`}
            aria-label={`View details for ${name}`}
            className="inline-flex h-10 items-center justify-center gap-1 rounded-full border border-line-strong bg-paper px-3 text-[0.66rem] font-semibold uppercase tracking-[0.1em] text-ink transition-colors hover:border-bronze hover:bg-bronze-soft/50 hover:text-bronze-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze/60 sm:px-3.5"
          >
            <span className="hidden sm:inline">Details</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  )
}
