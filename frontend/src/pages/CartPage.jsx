import { Link } from 'react-router-dom'
import {
  ArrowRight,
  ImageOff,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Truck,
} from 'lucide-react'
import Container from '../components/ui/Container'
import SectionHeading from '../components/ui/SectionHeading'
import Button from '../components/ui/Button'
import EmptyState from '../components/ui/EmptyState'
import { formatPrice } from '../lib/format'
import {
  FREE_SHIPPING_THRESHOLD,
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
  const freeShippingProgress =
    subtotal >= FREE_SHIPPING_THRESHOLD
      ? 100
      : Math.min(100, Math.round((subtotal / FREE_SHIPPING_THRESHOLD) * 100))

  if (loading) {
    return (
      <Container className="flex justify-center py-24">
        <LoadingSpinner showLabel label="Loading your cart…" />
      </Container>
    )
  }

  if (items.length === 0) {
    return (
      <div className="bg-canvas">
        <Container className="py-12 sm:py-16 lg:py-20">
          <SectionHeading
            eyebrow="Your Bag"
            title="Shopping Cart"
            description="Review the items in your shopping bag."
          />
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
      </div>
    )
  }

  return (
    <div className="bg-canvas">
      <Container className="py-10 sm:py-14 lg:py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionHeading
            eyebrow="Your Bag"
            title="Shopping Cart"
            description={`${itemCount} ${itemCount === 1 ? 'item' : 'items'} in your cart.`}
          />
          <Link
            to="/shop"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-bronze-dark underline-offset-4 hover:underline"
          >
            Continue shopping <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {syncError ? (
          <div className="mt-8">
            <ErrorMessage title="Cart sync problem" message={syncError} />
          </div>
        ) : null}

        <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_380px]">
          <div>
            <div className="overflow-hidden rounded-3xl border border-line bg-paper shadow-soft">
              <ul className="divide-y divide-line">
                {items.map((item) => (
                  <li key={cartKey(item)} className="flex gap-4 p-4 sm:gap-5 sm:p-6">
                    <Link to={`/product/${item.id}`} className="shrink-0">
                      {item.image ? (
                        <img
                          src={item.image}
                          alt={item.name ?? item.title ?? ''}
                          className="h-28 w-24 rounded-2xl border border-line object-cover sm:h-32 sm:w-28"
                          loading="lazy"
                        />
                      ) : (
                        <span className="flex h-28 w-24 items-center justify-center rounded-2xl border border-line bg-sand/40 text-muted sm:h-32 sm:w-28">
                          <ImageOff className="h-6 w-6" aria-hidden="true" />
                        </span>
                      )}
                    </Link>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <Link
                            to={`/product/${item.id}`}
                            className="font-display text-lg leading-snug text-ink transition-colors hover:text-bronze-dark sm:text-xl"
                          >
                            {item.name ?? item.title}
                          </Link>
                          {item.category ? (
                            <p className="mt-1 text-[0.64rem] font-semibold uppercase tracking-[0.18em] text-muted">
                              {item.category}
                            </p>
                          ) : null}
                          {(item.selectedSize || item.selectedColor) && (
                            <p className="mt-1.5 flex flex-wrap gap-1.5 text-xs text-muted">
                              {item.selectedSize ? (
                                <span className="rounded-full bg-cream px-2.5 py-0.5">
                                  Size: {item.selectedSize}
                                </span>
                              ) : null}
                              {item.selectedColor ? (
                                <span className="rounded-full bg-cream px-2.5 py-0.5">
                                  Colour: {item.selectedColor}
                                </span>
                              ) : null}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => removeItem(item.id, item.selectedSize ?? '', item.selectedColor ?? '')}
                          aria-label={`Remove ${item.name ?? 'item'} from cart`}
                          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-red-50 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>

                      <p className="mt-2 text-sm text-muted">
                        {formatPrice(item.price, 'NPR')}
                        {typeof item.stock === 'number' && item.stock <= 5 && item.stock > 0 ? (
                          <span className="ml-2 font-medium text-amber-700">Only {item.stock} left</span>
                        ) : null}
                      </p>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                        <div className="inline-flex items-center gap-1 rounded-full border border-line bg-paper p-1">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.id, item.quantity - 1, item.selectedSize ?? '', item.selectedColor ?? '')}
                            aria-label="Decrease quantity"
                            className="flex h-8 w-8 items-center justify-center rounded-full text-ink transition-colors hover:bg-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze/60"
                          >
                            <Minus className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <span className="min-w-8 text-center text-sm font-semibold" aria-live="polite">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.id, item.quantity + 1, item.selectedSize ?? '', item.selectedColor ?? '')}
                            disabled={typeof item.stock === 'number' && item.quantity >= item.stock}
                            aria-label="Increase quantity"
                            className="flex h-8 w-8 items-center justify-center rounded-full text-ink transition-colors hover:bg-ink/5 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze/60"
                          >
                            <Plus className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                        <p className="font-display text-lg font-semibold text-ink">
                          {formatPrice(item.price * item.quantity, 'NPR')}
                        </p>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-4 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={clearCart}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-muted underline-offset-4 transition-colors hover:text-red-600 hover:underline"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Clear cart
              </button>
              <p className="text-xs text-muted">
                Stock and prices are confirmed again at checkout.
              </p>
            </div>
          </div>

          <aside className="h-fit rounded-3xl border border-line bg-paper p-6 shadow-card lg:sticky lg:top-28">
            <h2 className="font-display text-2xl tracking-tight text-ink">Order Summary</h2>

            <div className="mt-5 rounded-2xl border border-line bg-cream/70 p-4">
              {amountToFreeShipping > 0 ? (
                <>
                  <p className="flex items-start gap-2 text-xs leading-relaxed text-ink/80">
                    <Truck className="mt-0.5 h-4 w-4 shrink-0 text-bronze-dark" aria-hidden="true" />
                    Add <span className="font-semibold">{formatPrice(amountToFreeShipping, 'NPR')}</span>{' '}
                    more to get free delivery.
                  </p>
                  <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-line">
                    <div
                      className="h-full rounded-full bg-bronze transition-all duration-500"
                      style={{ width: `${freeShippingProgress}%` }}
                    />
                  </div>
                </>
              ) : (
                <p className="flex items-start gap-2 text-xs leading-relaxed text-emerald-800">
                  <Truck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  Your order qualifies for free delivery.
                </p>
              )}
            </div>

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
              <div className="flex items-baseline justify-between border-t border-line pt-4">
                <dt className="font-display text-lg font-semibold text-ink">Total</dt>
                <dd className="font-display text-xl font-semibold text-ink">
                  {formatPrice(total, 'NPR')}
                </dd>
              </div>
            </dl>

            <Button as={Link} to="/checkout" size="lg" fullWidth className="mt-6">
              Proceed to Checkout <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
            <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[0.68rem] text-muted">
              <ShieldCheck className="h-3.5 w-3.5 text-bronze-dark" aria-hidden="true" />
              Cash on delivery · Pay when your order arrives
            </p>
            <Button as={Link} to="/shop" variant="secondary" fullWidth className="mt-4">
              Continue Shopping
            </Button>
          </aside>
        </div>
      </Container>
    </div>
  )
}
