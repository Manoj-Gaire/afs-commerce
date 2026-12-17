import { Link } from 'react-router-dom'
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, Truck } from 'lucide-react'
import Container from '../components/ui/Container'
import SectionHeading from '../components/ui/SectionHeading'
import Button from '../components/ui/Button'
import EmptyState from '../components/ui/EmptyState'
import { formatPrice } from '../lib/format'
import {
  FREE_SHIPPING_THRESHOLD,
  SHIPPING_FEE,
  computeDeliveryCharge,
} from '../lib/shipping'
import { useCart } from '../context/CartContext'
import LoadingSpinner from '../components/ui/LoadingSpinner'
import ErrorMessage from '../components/ui/ErrorMessage'

export default function CartPage() {
  const { items, loading, syncError, removeItem, updateQuantity, clearCart, subtotal, itemCount } = useCart()
  const cartKey = (item) => `${item.id}|${item.selectedSize ?? ''}|${item.selectedColor ?? ''}`

  const shippingFee = computeDeliveryCharge(subtotal)
  const total = subtotal + shippingFee
  const amountToFreeShipping = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal)

  if (loading) {
    return (
      <Container className="flex justify-center py-24">
        <LoadingSpinner showLabel label="Loading your cart…" />
      </Container>
    )
  }

  if (items.length === 0) {
    return (
      <Container className="py-16 sm:py-20">
        <SectionHeading eyebrow="Your Bag" title="Shopping Cart" description="Review the items in your shopping bag." />
        {syncError ? (
          <div className="mt-8">
            <ErrorMessage title="Cart sync problem" message={syncError} />
          </div>
        ) : null}
        <div className="mt-10">
          <EmptyState
            icon={ShoppingBag}
            title="Your cart is empty"
            description="Add products from the shop and they will appear here."
            action={
              <Button as={Link} to="/shop">
                Start Shopping <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            }
          />
        </div>
      </Container>
    )
  }

  return (
    <Container className="py-12 sm:py-16">
      <SectionHeading
        eyebrow="Your Bag"
        title="Shopping Cart"
        description={`${itemCount} ${itemCount === 1 ? 'item' : 'items'} in your cart.`}
      />

      {syncError ? (
        <div className="mt-8">
          <ErrorMessage title="Cart sync problem" message={syncError} />
        </div>
      ) : null}

      <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          {items.map((item) => (
            <article
              key={cartKey(item)}
              className="flex gap-4 rounded-xl border border-line bg-paper p-4"
            >
              <Link to={`/product/${item.id}`} className="shrink-0">
                {item.image ? (
                  <img
                    src={item.image}
                    alt={item.name ?? item.title ?? ''}
                    className="h-24 w-20 rounded-lg object-cover sm:h-28 sm:w-24"
                    loading="lazy"
                  />
                ) : (
                  <span className="flex h-24 w-20 items-center justify-center rounded-lg bg-canvas text-xs text-muted sm:h-28 sm:w-24">
                    No image
                  </span>
                )}
              </Link>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <Link
                      to={`/product/${item.id}`}
                      className="font-display text-lg leading-snug text-ink hover:text-bronze-dark"
                    >
                      {item.name ?? item.title}
                    </Link>
                    {item.category ? (
                      <p className="mt-0.5 text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-muted">
                        {item.category}
                      </p>
                    ) : null}
                    {(item.selectedSize || item.selectedColor) && (
                      <p className="mt-1 text-xs text-muted">
                        {item.selectedSize ? `Size: ${item.selectedSize}` : null}
                        {item.selectedSize && item.selectedColor ? ' · ' : null}
                        {item.selectedColor ? `Colour: ${item.selectedColor}` : null}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeItem(item.id, item.selectedSize ?? '', item.selectedColor ?? '')}
                    aria-label={`Remove ${item.name ?? 'item'} from cart`}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <p className="mt-1 text-sm text-muted">
                  {formatPrice(item.price, 'NPR')}
                  {typeof item.stock === 'number' && item.stock <= 5 && item.stock > 0 ? (
                    <span className="ml-2 text-amber-700">Only {item.stock} left</span>
                  ) : null}
                </p>

                <div className="mt-3 flex items-center justify-between gap-3">
                  <div className="inline-flex items-center gap-1 rounded-full border border-line px-1 py-1">
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.id, item.quantity - 1, item.selectedSize ?? '', item.selectedColor ?? '')}
                      aria-label="Decrease quantity"
                      className="flex h-8 w-8 items-center justify-center rounded-full text-ink transition-colors hover:bg-ink/5"
                    >
                      <Minus className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <span className="min-w-8 text-center text-sm font-medium" aria-live="polite">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.id, item.quantity + 1, item.selectedSize ?? '', item.selectedColor ?? '')}
                      disabled={
                        typeof item.stock === 'number' && item.quantity >= item.stock
                      }
                      aria-label="Increase quantity"
                      className="flex h-8 w-8 items-center justify-center rounded-full text-ink transition-colors hover:bg-ink/5 disabled:opacity-40"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                  <p className="text-sm font-semibold text-ink">
                    {formatPrice(item.price * item.quantity, 'NPR')}
                  </p>
                </div>
              </div>
            </article>
          ))}

          <button
            type="button"
            onClick={clearCart}
            className="text-sm font-medium text-muted underline-offset-4 transition-colors hover:text-red-600 hover:underline"
          >
            Clear cart
          </button>
        </div>

        <aside className="h-fit rounded-xl border border-line bg-paper p-6 lg:sticky lg:top-32">
          <h2 className="font-display text-xl text-ink">Order Summary</h2>

          {amountToFreeShipping > 0 ? (
            <p className="mt-4 flex items-start gap-2 rounded-lg bg-bronze-soft px-3 py-2.5 text-xs leading-relaxed text-ink/80">
              <Truck className="mt-0.5 h-4 w-4 shrink-0 text-bronze-dark" aria-hidden="true" />
              Add {formatPrice(amountToFreeShipping, 'NPR')} more to get free delivery.
            </p>
          ) : (
            <p className="mt-4 flex items-start gap-2 rounded-lg bg-emerald-50 px-3 py-2.5 text-xs leading-relaxed text-emerald-800">
              <Truck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              Your order qualifies for free delivery.
            </p>
          )}

          <dl className="mt-5 space-y-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted">Subtotal</dt>
              <dd className="font-medium text-ink">{formatPrice(subtotal, 'NPR')}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">Delivery</dt>
              <dd className="font-medium text-ink">
                {shippingFee === 0 ? 'Free' : formatPrice(shippingFee, 'NPR')}
              </dd>
            </div>
            <div className="flex justify-between border-t border-line pt-3 text-base">
              <dt className="font-semibold text-ink">Total</dt>
              <dd className="font-semibold text-ink">{formatPrice(total, 'NPR')}</dd>
            </div>
          </dl>

          <Button as={Link} to="/checkout" size="lg" fullWidth className="mt-6">
            Proceed to Checkout <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button as={Link} to="/shop" variant="secondary" fullWidth className="mt-3">
            Continue Shopping
          </Button>
        </aside>
      </div>
    </Container>
  )
}
