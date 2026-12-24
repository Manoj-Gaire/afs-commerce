import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CreditCard,
  Mail,
  MapPin,
  MessageSquare,
  Package,
  Phone,
  RefreshCw,
  Receipt,
  Truck,
  User,
} from 'lucide-react'
import Container from '../components/ui/Container'
import SectionHeading from '../components/ui/SectionHeading'
import Button from '../components/ui/Button'
import ErrorMessage from '../components/ui/ErrorMessage'
import LoadingSpinner from '../components/ui/LoadingSpinner'
import SuccessMessage from '../components/ui/SuccessMessage'
import OrderTimeline from '../components/order/OrderTimeline'
import CancelOrderDialog from '../components/order/CancelOrderDialog'
import { useToast } from '../components/ui/Toast'
import { formatPrice } from '../lib/format'
import { cn } from '../lib/cn'
import {
  PAYMENT_STATUS_STYLES,
  STATUS_STYLES,
  canCancelOrder,
  formatOrderDateTime,
  getStatusHistory,
  orderDisplayId,
  paymentMethodLabel,
  paymentStatusLabel,
  statusLabel,
  updatedByLabel,
} from '../lib/orders'
import { cancelOrder, getOrderById } from '../services/orderService'

const labelClass =
  'text-[0.64rem] font-semibold uppercase tracking-[0.16em] text-muted'

export default function OrderDetailsPage() {
  const { id } = useParams()
  const location = useLocation()
  const { toast } = useToast()
  const placed = location.state?.orderPlaced

  const [order, setOrder] = useState(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [actionNotice, setActionNotice] = useState('')
  const [cancelOpen, setCancelOpen] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [cancelError, setCancelError] = useState('')

  const loadOrder = useCallback(
    async ({ silent = false, background = false } = {}) => {
      if (!background) {
        if (silent) setRefreshing(true)
        else setLoading(true)
        setError('')
      }
      try {
        const data = await getOrderById(id)
        if (!data) throw new Error('Order not found.')
        setOrder(data)
      } catch (loadError) {
        if (background) return
        if (silent) {
          toast({
            type: 'error',
            title: 'Could not refresh order',
            message: loadError?.message || 'Please try again.',
          })
        } else {
          setError(loadError?.message || 'Unable to load this order right now.')
          setOrder(null)
        }
      } finally {
        if (!background) {
          if (silent) setRefreshing(false)
          else setLoading(false)
        }
      }
    },
    [id, toast],
  )

  useEffect(() => {
    loadOrder()
  }, [loadOrder])

  // Poll quietly so status changes made by the admin (or directly in MongoDB)
  // appear on the tracking timeline without a manual refresh.
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') loadOrder({ background: true })
    }
    const timer = window.setInterval(refresh, 10000)
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [loadOrder])

  // Support the "Track Order" links (/orders/:id#order-progress) by scrolling
  // to the tracking timeline once the order has loaded.
  useEffect(() => {
    if (loading || !order || location.hash !== '#order-progress') return undefined
    const timer = setTimeout(() => {
      document
        .getElementById('order-progress')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 100)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, location.hash])

  const handleRefresh = async () => {
    await loadOrder({ silent: true })
  }

  const handleCancel = async (reason) => {
    if (!order) return
    setCancelling(true)
    setCancelError('')
    try {
      const updated = await cancelOrder(order._id, reason)
      setOrder((prev) => ({
        ...prev,
        ...(updated ?? {}),
        status: updated?.status ?? 'cancelled',
        paymentStatus: updated?.paymentStatus ?? prev?.paymentStatus,
      }))
      setCancelOpen(false)
      setActionNotice('Your order has been cancelled and its items have been returned to stock.')
      toast({
        type: 'success',
        title: 'Order cancelled',
        message: `Order ${orderDisplayId(order)} has been cancelled.`,
      })
    } catch (cancelFailure) {
      setCancelError(cancelFailure?.message || 'Unable to cancel this order. Please try again.')
    } finally {
      setCancelling(false)
    }
  }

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
          className="inline-flex items-center gap-2 text-sm font-semibold text-bronze-dark underline-offset-4 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to Orders
        </Link>
        <div className="mt-8">
          <ErrorMessage
            title="Order unavailable"
            message={error || 'This order could not be found.'}
            onRetry={() => loadOrder()}
          />
        </div>
      </Container>
    )
  }

  const address = order.shippingAddress ?? {}
  const customer = order.customerDetails ?? {}
  const items = order.items ?? []
  const history = getStatusHistory(order)
  const itemCount = items.reduce((sum, item) => sum + (item.quantity ?? 0), 0)
  const paymentStatus = order.paymentStatus ?? 'pending'
  const displayId = orderDisplayId(order)
  const subtotal = Number(order.subtotal) || 0
  const shippingFee = Number(order.shippingFee ?? order.shippingCost) || 0
  const discount = Number(order.discount) || 0
  const total = Number(order.total ?? order.totalAmount) || 0
  const cancellable = canCancelOrder(order.status)

  const customerName = customer.name || address.name || order.user?.name || '—'
  const customerEmail = customer.email || address.email || order.user?.email || '—'
  const customerPhone = customer.phone || address.phone || '—'
  const altPhone = customer.altPhone || address.altPhone || ''
  const fullAddress =
    [address.address, address.landmark ? `Landmark: ${address.landmark}` : '']
      .filter(Boolean)
      .join(' · ') || '—'

  return (
    <div className="bg-canvas">
      <Container className="py-10 sm:py-14 lg:py-16">
        <Link
          to="/orders"
          className="inline-flex items-center gap-2 text-sm font-semibold text-bronze-dark underline-offset-4 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to Orders
        </Link>

        {placed ? (
          <section className="mt-6 overflow-hidden rounded-[1.75rem] border border-emerald-200 bg-gradient-to-br from-emerald-50 via-paper to-bronze-soft/50 p-6 shadow-card sm:p-8">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-start gap-4">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white shadow-[0_12px_24px_-14px_rgba(5,150,105,0.9)]">
                  <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
                </span>
                <div>
                  <p className="eyebrow text-emerald-700">Order Placed</p>
                  <h1 className="mt-2 font-display text-3xl tracking-tight text-ink sm:text-4xl">
                    Thank you for your order!
                  </h1>
                  <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink/70">
                    Your order has been received and is currently{' '}
                    <span className="font-semibold text-ink">{statusLabel(order.status)}</span>. Keep
                    this page to track its progress as it is prepared and delivered.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-3">
                <Button as="a" href="#order-progress" variant="secondary">
                  <Truck className="h-4 w-4" aria-hidden="true" /> Track Order
                </Button>
                <Button as={Link} to="/shop">
                  Continue Shopping <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
            <dl className="mt-6 grid gap-4 border-t border-emerald-200/70 pt-5 text-sm sm:grid-cols-2 lg:grid-cols-5">
              <div>
                <dt className={labelClass}>Order ID</dt>
                <dd className="mt-1 break-all font-mono text-xs font-semibold text-ink sm:text-sm">
                  {displayId}
                </dd>
              </div>
              <div>
                <dt className={labelClass}>Order Date</dt>
                <dd className="mt-1 font-medium text-ink">{formatOrderDateTime(order.createdAt)}</dd>
              </div>
              <div>
                <dt className={labelClass}>Total Amount</dt>
                <dd className="mt-1 font-medium text-ink">{formatPrice(total, 'NPR')}</dd>
              </div>
              <div>
                <dt className={labelClass}>Payment Method</dt>
                <dd className="mt-1 font-medium text-ink">{paymentMethodLabel(order.paymentMethod)}</dd>
              </div>
              <div>
                <dt className={labelClass}>Current Order Status</dt>
                <dd className="mt-1">
                  <span
                    className={cn(
                      'inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider',
                      STATUS_STYLES[order.status] ?? STATUS_STYLES.pending,
                    )}
                  >
                    {statusLabel(order.status)}
                  </span>
                </dd>
              </div>
            </dl>
          </section>
        ) : null}

        <div className="mt-8 flex flex-wrap items-end justify-between gap-4">
          <SectionHeading
            eyebrow="Order Details"
            title={`Order ${displayId}`}
            description={`Placed ${formatOrderDateTime(order.createdAt)} · ${itemCount} ${
              itemCount === 1 ? 'item' : 'items'
            }`}
          />
          <div className="flex flex-wrap items-center gap-2">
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
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-paper px-3.5 text-xs font-semibold uppercase tracking-[0.12em] text-ink/70 transition-colors hover:border-ink/40 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze/50 disabled:opacity-60"
            >
              <RefreshCw
                className={cn('h-3.5 w-3.5', refreshing && 'animate-spin')}
                aria-hidden="true"
              />
              Refresh
            </button>
          </div>
        </div>

        {actionNotice ? (
          <SuccessMessage className="mt-6" title="Order updated" message={actionNotice} />
        ) : null}

        <section
          id="order-progress"
          className="mt-8 scroll-mt-28 rounded-[1.75rem] border border-line bg-paper p-6 shadow-card sm:p-8"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2.5 font-display text-2xl tracking-tight text-ink">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-bronze/20 bg-bronze-soft/70 text-bronze-dark">
                  <Truck className="h-5 w-5" aria-hidden="true" />
                </span>
                Order Tracking
              </h2>
              <p className="mt-2 text-sm text-muted">
                Follow your order from confirmation to delivery. Current status:{' '}
                <span className="font-semibold text-ink">{statusLabel(order.status)}</span>.
              </p>
            </div>
          </div>
          <div className="mt-6">
            <OrderTimeline order={order} />
          </div>

          {history.length > 0 ? (
            <div className="mt-6 border-t border-line pt-6">
              <h3 className="eyebrow">Status History</h3>
              <ol className="mt-4 space-y-4">
                {history.map((entry, index) => (
                  <li key={`${entry.status}-${index}`} className="flex items-start gap-3 text-sm">
                    <span
                      aria-hidden="true"
                      className={cn(
                        'mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full',
                        entry.status === 'cancelled' ? 'bg-red-500' : 'bg-bronze',
                      )}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                        <p className="font-medium text-ink">{statusLabel(entry.status)}</p>
                        <p className="text-xs text-muted">{formatOrderDateTime(entry.updatedAt)}</p>
                      </div>
                      <p className="text-xs leading-relaxed text-muted">
                        Updated by {updatedByLabel(entry.updatedBy)}
                        {entry.note ? ` · ${entry.note}` : ''}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          ) : null}

          <p className="mt-5 border-t border-line pt-4 font-mono text-xs text-muted">
            Order ID: {order._id}
          </p>
        </section>

        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
          <div className="space-y-6">
            <section className="rounded-[1.75rem] border border-line bg-paper p-6 shadow-soft sm:p-8">
              <h2 className="flex items-center gap-2.5 font-display text-2xl tracking-tight text-ink">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-bronze/20 bg-bronze-soft/70 text-bronze-dark">
                  <Package className="h-5 w-5" aria-hidden="true" />
                </span>
                Ordered Products
              </h2>
              <ul className="mt-5 divide-y divide-line">
                {items.map((item, index) => (
                  <li
                    key={`${item.product}-${index}`}
                    className="flex items-center gap-4 py-4 first:pt-0 last:pb-0"
                  >
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.name}
                        className="h-16 w-14 shrink-0 rounded-xl border border-line object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <span className="flex h-16 w-14 shrink-0 items-center justify-center rounded-xl bg-canvas">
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
                          {[
                            item.selectedSize ? `Size: ${item.selectedSize}` : '',
                            item.selectedColor ? `Colour: ${item.selectedColor}` : '',
                          ]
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

            <section className="rounded-[1.75rem] border border-line bg-paper p-6 shadow-soft sm:p-8">
              <h2 className="flex items-center gap-2.5 font-display text-2xl tracking-tight text-ink">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-bronze/20 bg-bronze-soft/70 text-bronze-dark">
                  <User className="h-5 w-5" aria-hidden="true" />
                </span>
                Customer Information
              </h2>
              <dl className="mt-5 grid gap-5 text-sm sm:grid-cols-2">
                <div className="flex items-start gap-2.5">
                  <User className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                  <div>
                    <dt className={labelClass}>Full name</dt>
                    <dd className="mt-0.5 font-medium text-ink">{customerName}</dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                  <div className="min-w-0">
                    <dt className={labelClass}>Email address</dt>
                    <dd className="mt-0.5 break-all font-medium text-ink">{customerEmail}</dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                  <div>
                    <dt className={labelClass}>Phone number</dt>
                    <dd className="mt-0.5 font-medium text-ink">{customerPhone}</dd>
                  </div>
                </div>
                {altPhone ? (
                  <div className="flex items-start gap-2.5">
                    <Phone className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                    <div>
                      <dt className={labelClass}>Alternative phone</dt>
                      <dd className="mt-0.5 font-medium text-ink">{altPhone}</dd>
                    </div>
                  </div>
                ) : null}
              </dl>
            </section>

            <section className="rounded-[1.75rem] border border-line bg-paper p-6 shadow-soft sm:p-8">
              <h2 className="flex items-center gap-2.5 font-display text-2xl tracking-tight text-ink">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-bronze/20 bg-bronze-soft/70 text-bronze-dark">
                  <MapPin className="h-5 w-5" aria-hidden="true" />
                </span>
                Shipping Information
              </h2>
              <dl className="mt-5 grid gap-5 text-sm sm:grid-cols-2">
                <div>
                  <dt className={labelClass}>Province</dt>
                  <dd className="mt-0.5 font-medium text-ink">{address.province || '—'}</dd>
                </div>
                <div>
                  <dt className={labelClass}>District</dt>
                  <dd className="mt-0.5 font-medium text-ink">{address.district || '—'}</dd>
                </div>
                <div>
                  <dt className={labelClass}>City / Municipality</dt>
                  <dd className="mt-0.5 font-medium text-ink">{address.city || '—'}</dd>
                </div>
                <div>
                  <dt className={labelClass}>Country</dt>
                  <dd className="mt-0.5 font-medium text-ink">{address.country || 'Nepal'}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className={labelClass}>Full delivery address</dt>
                  <dd className="mt-0.5 font-medium leading-relaxed text-ink">
                    {address.address || '—'}
                  </dd>
                </div>
                {address.landmark ? (
                  <div className="sm:col-span-2">
                    <dt className={labelClass}>Landmark</dt>
                    <dd className="mt-0.5 font-medium text-ink">{address.landmark}</dd>
                  </div>
                ) : null}
                {address.instructions ? (
                  <div className="flex items-start gap-2.5 sm:col-span-2">
                    <MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                    <div>
                      <dt className={labelClass}>Delivery instructions</dt>
                      <dd className="mt-0.5 leading-relaxed text-ink/80">{address.instructions}</dd>
                    </div>
                  </div>
                ) : null}
              </dl>
              <p className="mt-4 rounded-xl bg-cream/70 px-3.5 py-3 text-xs leading-relaxed text-muted">
                Deliver to:{' '}
                {[address.address, address.landmark, address.city, address.district, address.province, address.country]
                  .filter(Boolean)
                  .join(', ') || fullAddress}
              </p>
            </section>
          </div>

          <aside className="h-fit space-y-5 lg:sticky lg:top-28">
            <section className="rounded-[1.75rem] border border-line bg-paper p-6 shadow-card">
              <h2 className="flex items-center gap-2.5 font-display text-2xl tracking-tight text-ink">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-bronze/20 bg-bronze-soft/70 text-bronze-dark">
                  <CreditCard className="h-5 w-5" aria-hidden="true" />
                </span>
                Payment Summary
              </h2>
              <div className="mt-4 rounded-2xl border border-line bg-cream/60 px-4 py-3.5 text-sm">
                <p className="font-semibold text-ink">{paymentMethodLabel(order.paymentMethod)}</p>
                <p className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted">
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
                  <dd className="font-medium text-ink">{formatPrice(subtotal, 'NPR')}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">Shipping cost</dt>
                  <dd className="font-medium text-ink">
                    {shippingFee === 0 ? 'Free' : formatPrice(shippingFee, 'NPR')}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">Discount</dt>
                  <dd className="font-medium text-ink">
                    {discount > 0 ? `− ${formatPrice(discount, 'NPR')}` : '—'}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between border-t border-line pt-4">
                  <dt className="font-display text-lg font-semibold text-ink">Grand Total</dt>
                  <dd className="font-display text-xl font-semibold text-ink">
                    {formatPrice(total, 'NPR')}
                  </dd>
                </div>
              </dl>

              {cancellable ? (
                <div className="mt-5 border-t border-line pt-5">
                  <Button
                    type="button"
                    variant="danger"
                    fullWidth
                    onClick={() => {
                      setCancelError('')
                      setCancelOpen(true)
                    }}
                  >
                    Cancel Order
                  </Button>
                  <p className="mt-2.5 text-center text-[0.7rem] leading-relaxed text-muted">
                    You can cancel this order while it is {statusLabel(order.status).toLowerCase()}.
                  </p>
                </div>
              ) : order.status === 'delivered' ? (
                <p className="mt-5 flex items-center gap-2 border-t border-line pt-4 text-xs text-muted">
                  <Receipt className="h-4 w-4 shrink-0" aria-hidden="true" /> This order has been
                  delivered and can no longer be cancelled.
                </p>
              ) : order.status === 'cancelled' ? (
                <p className="mt-5 border-t border-line pt-4 text-xs text-muted">
                  This order has been cancelled.
                </p>
              ) : null}
            </section>

            <Button as={Link} to="/orders" variant="secondary" fullWidth>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All Orders
            </Button>
            <Button as={Link} to="/shop" fullWidth>
              Continue Shopping
            </Button>
          </aside>
        </div>

        <CancelOrderDialog
          key={cancelOpen ? order._id : 'closed'}
          order={cancelOpen ? order : null}
          busy={cancelling}
          error={cancelError}
          onClose={() => {
            if (!cancelling) setCancelOpen(false)
          }}
          onConfirm={handleCancel}
        />
      </Container>
    </div>
  )
}
