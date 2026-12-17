import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  CreditCard,
  MapPin,
  MessageSquare,
  Package,
  Phone,
  Receipt,
  Truck,
  User,
  XCircle,
} from 'lucide-react'
import Container from '../components/ui/Container'
import SectionHeading from '../components/ui/SectionHeading'
import Button from '../components/ui/Button'
import ErrorMessage from '../components/ui/ErrorMessage'
import LoadingSpinner from '../components/ui/LoadingSpinner'
import SuccessMessage from '../components/ui/SuccessMessage'
import { formatPrice } from '../lib/format'
import { cn } from '../lib/cn'
import {
  ORDER_TIMELINE,
  PAYMENT_STATUS_STYLES,
  STATUS_STYLES,
  formatOrderDateTime,
  paymentStatusLabel,
  shortOrderId,
  statusLabel,
} from '../lib/orders'
import { getOrderById } from '../services/orderService'

const TIMELINE_META = {
  pending: { label: 'Pending', hint: 'Order received' },
  confirmed: { label: 'Confirmed', hint: 'Order confirmed' },
  processing: { label: 'Processing', hint: 'Preparing your items' },
  shipped: { label: 'Shipped', hint: 'On the way' },
  delivered: { label: 'Delivered', hint: 'Handed over' },
}

function OrderTimeline({ order }) {
  const cancelled = order?.status === 'cancelled'
  const activeIndex = ORDER_TIMELINE.indexOf(order?.status)

  if (cancelled) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50/70 p-5">
        <div className="flex items-start gap-3">
          <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" aria-hidden="true" />
          <div>
            <p className="font-semibold text-red-700">Order cancelled</p>
            <p className="mt-1 text-sm leading-relaxed text-red-700/80">
              This order was cancelled and will not be delivered. Any reserved stock has been
              returned to the store.
            </p>
            {order.updatedAt ? (
              <p className="mt-2 text-xs text-red-700/70">
                Last updated {formatOrderDateTime(order.updatedAt)}
              </p>
            ) : null}
          </div>
        </div>
      </div>
    )
  }

  return (
    <ol className="grid gap-4 sm:grid-cols-5 sm:gap-2">
      {ORDER_TIMELINE.map((step, index) => {
        const done = index <= activeIndex
        const current = index === activeIndex
        const meta = TIMELINE_META[step]
        return (
          <li key={step} className="relative flex items-start gap-3 sm:flex-col sm:items-center sm:text-center">
            {index < ORDER_TIMELINE.length - 1 ? (
              <span
                aria-hidden="true"
                className={cn(
                  'absolute left-[15px] top-8 hidden h-[2px] w-[calc(100%-30px)] sm:block',
                  index < activeIndex ? 'bg-bronze' : 'bg-line',
                )}
              />
            ) : null}
            <span
              className={cn(
                'relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-semibold transition-colors',
                done
                  ? 'border-bronze bg-bronze text-white'
                  : 'border-line bg-paper text-muted',
                current && 'ring-4 ring-bronze/15',
              )}
            >
              {done ? <Check className="h-4 w-4" aria-hidden="true" /> : index + 1}
            </span>
            <span className={cn('sm:mt-2', done ? 'text-ink' : 'text-muted')}>
              <span className="block text-sm font-semibold">{meta.label}</span>
              <span className="block text-xs leading-relaxed text-muted">{meta.hint}</span>
              {current ? (
                <span className="mt-1 inline-block rounded-full bg-bronze-soft px-2 py-0.5 text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-bronze-dark">
                  Current status
                </span>
              ) : null}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

export default function OrderDetailsPage() {
  const { id } = useParams()
  const location = useLocation()
  const placed = location.state?.orderPlaced

  const [order, setOrder] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadOrder = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await getOrderById(id)
      if (!data) throw new Error('Order not found.')
      setOrder(data)
    } catch (loadError) {
      setError(loadError?.message || 'Unable to load this order right now.')
      setOrder(null)
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    loadOrder()
  }, [loadOrder])

  if (loading) {
    return (
      <Container className="flex justify-center py-24">
        <LoadingSpinner showLabel label="Loading order details…" />
      </Container>
    )
  }

  if (error || !order) {
    return (
      <Container className="py-12 sm:py-16">
        <Link
          to="/orders"
          className="inline-flex items-center gap-2 text-sm font-medium text-bronze hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to Orders
        </Link>
        <div className="mt-8">
          <ErrorMessage
            title="Order unavailable"
            message={error || 'This order could not be found.'}
            onRetry={loadOrder}
          />
        </div>
      </Container>
    )
  }

  const address = order.shippingAddress ?? {}
  const items = order.items ?? []
  const itemCount = items.reduce((sum, item) => sum + (item.quantity ?? 0), 0)
  const paymentStatus = order.paymentStatus ?? 'pending'

  return (
    <Container className="py-12 sm:py-16">
      <Link
        to="/orders"
        className="inline-flex items-center gap-2 text-sm font-medium text-bronze hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to Orders
      </Link>

      <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
        <SectionHeading
          eyebrow="Order Details"
          title={`Order #${shortOrderId(order._id)}`}
          description={`Placed ${formatOrderDateTime(order.createdAt)} · ${itemCount} ${
            itemCount === 1 ? 'item' : 'items'
          }`}
        />
        <span
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider',
            STATUS_STYLES[order.status] ?? STATUS_STYLES.pending,
          )}
        >
          {order.status === 'delivered' ? (
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          ) : null}
          {statusLabel(order.status)}
        </span>
      </div>

      {placed ? (
        <SuccessMessage
          className="mt-8"
          title="Order placed successfully"
          message="Thank you for shopping with AFS Commerce. Keep this page for your order reference."
        />
      ) : null}

      <section className="mt-8 rounded-xl border border-line bg-paper p-6 sm:p-8">
        <h2 className="flex items-center gap-2 font-display text-xl text-ink">
          <Truck className="h-5 w-5 text-bronze" aria-hidden="true" /> Order Progress
        </h2>
        <div className="mt-6">
          <OrderTimeline order={order} />
        </div>
        <p className="mt-5 border-t border-line pt-4 font-mono text-xs text-muted">
          Order ID: {order._id}
        </p>
      </section>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="space-y-8">
          <section className="rounded-xl border border-line bg-paper p-6 sm:p-8">
            <h2 className="flex items-center gap-2 font-display text-xl text-ink">
              <Package className="h-5 w-5 text-bronze" aria-hidden="true" /> Items Purchased
            </h2>
            <ul className="mt-5 divide-y divide-line">
              {items.map((item, index) => (
                <li key={`${item.product}-${index}`} className="flex items-center gap-4 py-4 first:pt-0 last:pb-0">
                  {item.image ? (
                    <img
                      src={item.image}
                      alt=""
                      className="h-16 w-14 shrink-0 rounded-lg object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <span className="flex h-16 w-14 shrink-0 items-center justify-center rounded-lg bg-canvas">
                      <Package className="h-5 w-5 text-muted" aria-hidden="true" />
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-ink">{item.name}</p>
                    <p className="mt-1 text-xs text-muted">
                      Qty {item.quantity} × {formatPrice(item.price, 'NPR')}
                    </p>
                    {item.selectedSize || item.selectedColor ? (
                      <p className="mt-1 text-[0.7rem] text-muted/80">
                        {[item.selectedSize ? `Size: ${item.selectedSize}` : '',
                          item.selectedColor ? `Colour: ${item.selectedColor}` : '']
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    ) : null}
                  </div>
                  <p className="text-sm font-semibold text-ink">
                    {formatPrice(item.price * item.quantity, 'NPR')}
                  </p>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-xl border border-line bg-paper p-6 sm:p-8">
            <h2 className="flex items-center gap-2 font-display text-xl text-ink">
              <MapPin className="h-5 w-5 text-bronze" aria-hidden="true" /> Delivery Information
            </h2>
            <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
              <div className="flex items-start gap-2.5">
                <User className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                <div>
                  <dt className="text-xs uppercase tracking-[0.14em] text-muted">Customer</dt>
                  <dd className="mt-0.5 font-medium text-ink">{address.name || '—'}</dd>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                <div>
                  <dt className="text-xs uppercase tracking-[0.14em] text-muted">Phone</dt>
                  <dd className="mt-0.5 font-medium text-ink">{address.phone || '—'}</dd>
                </div>
              </div>
              {address.email ? (
                <div className="flex items-start gap-2.5">
                  <Receipt className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                  <div>
                    <dt className="text-xs uppercase tracking-[0.14em] text-muted">Email</dt>
                    <dd className="mt-0.5 break-all font-medium text-ink">{address.email}</dd>
                  </div>
                </div>
              ) : null}
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                <div>
                  <dt className="text-xs uppercase tracking-[0.14em] text-muted">Address</dt>
                  <dd className="mt-0.5 font-medium text-ink">
                    {[address.address, address.city, address.country].filter(Boolean).join(', ') ||
                      '—'}
                  </dd>
                </div>
              </div>
              {address.instructions ? (
                <div className="flex items-start gap-2.5 sm:col-span-2">
                  <MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                  <div>
                    <dt className="text-xs uppercase tracking-[0.14em] text-muted">
                      Delivery instructions
                    </dt>
                    <dd className="mt-0.5 leading-relaxed text-ink/80">{address.instructions}</dd>
                  </div>
                </div>
              ) : null}
            </dl>
          </section>
        </div>

        <aside className="h-fit space-y-6 lg:sticky lg:top-32">
          <section className="rounded-xl border border-line bg-paper p-6">
            <h2 className="flex items-center gap-2 font-display text-xl text-ink">
              <CreditCard className="h-5 w-5 text-bronze" aria-hidden="true" /> Payment
            </h2>
            <div className="mt-4 rounded-lg bg-canvas px-4 py-3 text-sm">
              <p className="font-semibold text-ink">Cash on Delivery (COD)</p>
              <p className="mt-1 flex items-center gap-2 text-xs text-muted">
                Payment status:
                <span
                  className={cn(
                    'inline-flex rounded-full px-2 py-0.5 text-[0.62rem] font-semibold uppercase tracking-wider',
                    PAYMENT_STATUS_STYLES[paymentStatus] ?? PAYMENT_STATUS_STYLES.pending,
                  )}
                >
                  {paymentStatusLabel(paymentStatus)}
                </span>
              </p>
            </div>

            <dl className="mt-5 space-y-3 border-t border-line pt-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">Subtotal</dt>
                <dd className="font-medium text-ink">{formatPrice(order.subtotal, 'NPR')}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Delivery</dt>
                <dd className="font-medium text-ink">
                  {Number(order.shippingFee) === 0
                    ? 'Free'
                    : formatPrice(order.shippingFee, 'NPR')}
                </dd>
              </div>
              <div className="flex justify-between border-t border-line pt-3 text-base">
                <dt className="font-semibold text-ink">Total</dt>
                <dd className="font-semibold text-ink">{formatPrice(order.total, 'NPR')}</dd>
              </div>
            </dl>
          </section>

          <Button as={Link} to="/orders" variant="secondary" fullWidth>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All Orders
          </Button>
          <Button as={Link} to="/shop" fullWidth>
            Continue Shopping
          </Button>
        </aside>
      </div>
    </Container>
  )
}
