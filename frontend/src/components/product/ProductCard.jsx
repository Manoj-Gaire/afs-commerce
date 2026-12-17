import { Link } from 'react-router-dom'
import { Heart, ImageOff, ShoppingBag, Star } from 'lucide-react'
import { cn } from '../../lib/cn'
import { formatPrice } from '../../lib/format'
import Button from '../ui/Button'
import { useCart } from '../../context/CartContext'
import { useWishlist } from '../../context/WishlistContext'

export default function ProductCard({ product = {}, currency = 'NPR', className }) {
  const { addItem } = useCart()
  const { toggleItem, isInWishlist } = useWishlist()

  const name = product.name ?? product.title ?? ''
  const { image, price, compareAtPrice, category, rating, ratingCount } = product
  const stock = typeof product.stock === 'number' ? product.stock : null
  const inStock = product.inStock ?? (stock === null ? true : stock > 0)
  const hasDiscount =
    typeof compareAtPrice === 'number' && typeof price === 'number' && compareAtPrice > price
  const derivedBadge = product.badge ?? (hasDiscount ? 'Sale' : null)
  const isWishlisted = isInWishlist(product.id)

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
      <div className="relative overflow-hidden rounded-xl border border-line bg-paper">
        <Link
          to={`/product/${product.id}`}
          aria-label={name ? `View ${name}` : 'View product'}
          className="block aspect-[4/5] w-full overflow-hidden"
        >
          {image ? (
            <img
              src={image}
              alt={name}
              loading="lazy"
              className={cn(
                'h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]',
                !inStock && 'opacity-60 saturate-50',
              )}
            />
          ) : (
            <span className="flex h-full w-full items-center justify-center bg-canvas text-muted">
              <ImageOff className="h-8 w-8" aria-hidden="true" />
            </span>
          )}
        </Link>

        {derivedBadge ? (
          <span className="absolute left-3 top-3 z-10 rounded-full bg-ink px-2.5 py-1 text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-white shadow-sm">
            {derivedBadge}
          </span>
        ) : null}

        {hasDiscount ? (
          <span className="absolute right-3 top-3 z-10 rounded-full bg-bronze px-2.5 py-1 text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-white shadow-sm">
            -{Math.round(((compareAtPrice - price) / compareAtPrice) * 100)}%
          </span>
        ) : null}

        <button
          type="button"
          onClick={handleWishlistToggle}
          className={cn(
            'absolute bottom-3 right-3 z-10 flex h-9 w-9 items-center justify-center rounded-full shadow-sm transition-colors',
            isWishlisted
              ? 'bg-ink text-white'
              : 'border border-line bg-paper text-ink/80 hover:bg-ink hover:text-white',
          )}
          aria-label={
            isWishlisted ? `Remove ${name} from wishlist` : `Add ${name} to wishlist`
          }
          aria-pressed={isWishlisted}
        >
          <Heart className="h-4 w-4" fill={isWishlisted ? 'currentColor' : 'none'} />
        </button>
      </div>

      <div className="mt-4 flex flex-1 flex-col gap-1">
        {category ? (
          <span className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-muted">
            {category}
          </span>
        ) : null}

        <h3 className="font-display text-lg leading-snug text-ink">
          <Link to={`/product/${product.id}`} className="transition-colors hover:text-bronze-dark">
            {name}
          </Link>
        </h3>

        {rating ? (
          <span className="flex items-center gap-1 text-xs text-muted">
            <Star className="h-3.5 w-3.5 fill-bronze text-bronze" aria-hidden="true" />
            {Number(rating).toFixed(1)}
            {ratingCount ? <span className="text-muted/80">({ratingCount})</span> : null}
          </span>
        ) : null}

        <div className="mt-1 flex items-baseline gap-2">
          <span className="text-sm font-semibold text-ink">{formatPrice(price, currency)}</span>
          {hasDiscount ? (
            <span className="text-xs text-muted line-through">
              {formatPrice(compareAtPrice, currency)}
            </span>
          ) : null}
        </div>

        <p
          className={cn(
            'text-xs',
            !inStock ? 'text-red-600' : stock !== null && stock <= 5 ? 'text-amber-700' : 'text-emerald-700',
          )}
        >
          {!inStock ? 'Out of stock' : stock !== null && stock <= 5 ? `Only ${stock} left` : 'In stock'}
        </p>

        <div className="mt-auto flex gap-2 pt-3">
          <Button
            size="sm"
            fullWidth
            onClick={handleAddToCart}
            disabled={!inStock}
            className="h-10"
          >
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            {inStock ? 'Add to Cart' : 'Out of Stock'}
          </Button>
          <Button as={Link} to={`/product/${product.id}`} variant="secondary" size="sm" className="h-10 px-3">
            Details
          </Button>
        </div>
      </div>
    </article>
  )
}
