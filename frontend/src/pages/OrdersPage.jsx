import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  ArrowRight,
  CheckCircle2,
  Package,
  Truck,
  XCircle,
} from 'lucide-react'
import Container from '../components/ui/Container'
import SectionHeading from '../components/ui/SectionHeading'
import Button from '../components/ui/Button'
import EmptyState from '../components/ui/EmptyState'
import ErrorMessage from '../components/ui/ErrorMessage'
import LoadingSpinner from '../components/ui/LoadingSpinner'
import SuccessMessage from '../components/ui/SuccessMessage'
import CancelOrderDialog from '../components/order/CancelOrderDialog'
import { useToast } from '../components/ui/Toast'
import { formatPrice } from '../lib/format'
import { cn } from '../lib/cn'
import {
  ORDER_TIMELINE,
  ORDER_TIMELINE_META,
  STATUS_STYLES,
  canCancelOrder,
  formatOrderDate,
  orderDisplayId,
  paymentMethodLabel,
  paymentStatusLabel,
  statusLabel,
} from '../lib/orders'
import { cancelOrder, getMyOrders } from '../services/orderService'

function OrderProgressBar({ order }) {
  const cancelled = order.status === 'cancelled'
  const activeIndex = ORDER_TIMELINE.indexOf(order.status)

  if (cancelled) {
    return (
      <div className="mt-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50/70 px-3.5 py-2.5 text-xs font-medium text-red-700">
        <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> This order was cancelled.
      </div>
    )
  }

  return (
    <div className="mt-4">
      <div className="flex items-center gap-1.5" aria-hidden="true">
        {ORDER_TIMELINE.map((step, index) => (
          <span
            key={step}
            className={cn(
              'h-1.5 flex-1 rounded-full transition-colors',
              index <= activeIndex ? 'bg-bronze' : 'bg-line',
            )}
          />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[0.66rem] font-semibold uppercase tracking-[0.14em]">
        <span className={activeIndex >= 0 ? 'text-bronze-dark' : 'text-muted'}>
          {ORDER_TIMELINE_META[order.status]?.label ?? statusLabel(order.status)}
        </span>
        <span className="text-muted">
          Step {Math.max(1, activeIndex + 1)} of {ORDER_TIMELINE.length}
        </span>
      </div>
    </div>
  )
}

export default function OrdersPage() {
  const location = useLocation()
  const { toast } = useToast()
  const placed = location.state?.orderPlaced
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [cancelTarget, setCancelTarget] = useState(null)
  const [cancelling, setCancelling] = useState(false)
  const [cancelError, setCancelError] = useState('')

  const loadOrders = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setLoading(true)
      setError('')
    }
    try {
      const data = await getMyOrders()
      setOrders(data)
      if (silent) setError('')
    } catch (loadError) {
      if (!silent) {
        setError(loadError?.message || 'Unable to load your orders right now.')
      }
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadOrders()
  }, [loadOrders])

  // Keep order statuses fresh automatically so changes made by the admin (or
  // directly in MongoDB) show up without a manual page reload.
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') loadOrders({ silent: true })
    }
    const timer = window.setInterval(refresh, 10000)
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [loadOrders])

  const handleCancel = async (reason) => {
    if (!cancelTarget) return
    setCancelling(true)
    setCancelError('')
    try {
      const updated = await cancelOrder(cancelTarget._id, reason)
      setOrders((prev) =>
        prev.map((item) =>
          item._id === cancelTarget._id
            ? {
                ...item,
                ...(updated ?? {}),
                status: updated?.status ?? 'cancelled',
                paymentStatus: updated?.paymentStatus ?? item.paymentStatus,
              }
            : item,
        ),
      )
      setNotice(
        `Order ${orderDisplayId(cancelTarget)} has been cancelled and its items returned to stock.`,
      )
      toast({
        type: 'success',
        title: 'Order cancelled',
        message: `Order ${orderDisplayId(cancelTarget)} was cancelled successfully.`,
      })
      setCancelTarget(null)
    } catch (cancelFailure) {
      setCancelError(cancelFailure?.message || 'Unable to cancel this order. Please try again.')
    } finally {
      setCancelling(false)
    }
  }

  return (
    <div className="bg-canvas">
      <Container className="py-10 sm:py-14 lg:py-16">
        <SectionHeading
          eyebrow="Orders"
          title="My Orders"
          description="Track your purchases, check delivery progress and review your order details."
        />

        {placed ? (
          <SuccessMessage
            className="mt-8"
            title="Order placed successfully"
            message="Thank you for shopping with AFS Commerce. Your order is being prepared for cash-on-delivery dispatch."
          />
        ) : null}

        {notice ? (
          <SuccessMessage className="mt-6" title="Order updated" message={notice} />
        ) : null}

        <div className="mt-10">
          {loading ? (
            <div className="flex justify-center py-16">
              <LoadingSpinner showLabel label="Loading your orders…" />
            </div>
          ) : error ? (
            <ErrorMessage title="Orders unavailable" message={error} onRetry={loadOrders} />
          ) : orders.length === 0 ? (
            <EmptyState
              icon={Package}
              title="No orders yet"
              description="Your order history will appear here once you place your first order."
              action={
                <Button as={Link} to="/shop" variant="secondary">
                  Start Shopping
                </Button>
              }
            />
          ) : (
            <div className="space-y-5">
              {orders.map((order) => {
                const itemCount = (order.items ?? []).reduce(
                  (sum, item) => sum + (item.quantity ?? 0),
                  0,
                )
                const displayId = orderDisplayId(order)
                const cancellable = canCancelOrder(order.status)
                const address = order.shippingAddress ?? {}

                return (
                  <article
                    key={order._id}
                    className="rounded-[1.75rem] border border-line bg-paper p-5 shadow-soft transition-shadow duration-300 hover:shadow-card sm:p-7"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="break-all font-display text-xl tracking-tight text-ink sm:text-2xl">
                          Order {displayId}
                        </h2>
                        <p className="mt-1 text-xs text-muted">
                          Placed {formatOrderDate(order.createdAt)} · {itemCount}{' '}
                          {itemCount === 1 ? 'item' : 'items'} ·{' '}
                          {paymentMethodLabel(order.paymentMethod)}
                        </p>
                        <p className="mt-1 font-mono text-[0.68rem] text-muted/70">{order._id}</p>
                      </div>
                      <span
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[0.68rem] font-semibold uppercase tracking-wider',
                          STATUS_STYLES[order.status] ?? STATUS_STYLES.pending,
                        )}
                      >
                        {order.status === 'delivered' ? (
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : null}
                        {statusLabel(order.status)}
                      </span>
                    </div>

                    <OrderProgressBar order={order} />

                    <ul className="mt-5 flex flex-wrap gap-3">
                      {(order.items ?? []).map((item, index) => (
                        <li
                          key={`${item.product}-${index}`}
                          className="flex items-center gap-3 rounded-2xl border border-line bg-canvas/60 py-2 pl-2 pr-3.5"
                        >
                          {item.image ? (
                            <img
                              src={item.image}
                              alt=""
                              className="h-12 w-10 rounded-xl object-cover"
                              loading="lazy"
                            />
                          ) : (
                            <span className="flex h-12 w-10 items-center justify-center rounded-xl bg-line/60">
                              <Package className="h-4 w-4 text-muted" aria-hidden="true" />
                            </span>
                          )}
                          <span className="text-sm">
                            <span className="block font-medium text-ink">{item.name}</span>
                            <span className="text-xs text-muted">
                              Qty {item.quantity} × {formatPrice(item.price, 'NPR')}
                            </span>
                            {item.selectedSize || item.selectedColor ? (
                              <span className="mt-0.5 block text-[0.68rem] text-muted/80">
                                {[
                                  item.selectedSize ? `Size: ${item.selectedSize}` : '',
                                  item.selectedColor ? `Colour: ${item.selectedColor}` : '',
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </span>
                            ) : null}
                          </span>
                        </li>
                      ))}
                    </ul>

                    <div className="mt-5 flex flex-col gap-4 border-t border-line pt-5 text-sm lg:flex-row lg:items-center lg:justify-between">
                      <p className="max-w-md text-xs leading-relaxed text-muted">
                        {[address.address, address.city, address.district, address.province, address.country]
                          .filter(Boolean)
                          .join(', ') || '—'}
                      </p>
                      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                        <p className="font-semibold text-ink sm:text-right">
                          Total: {formatPrice(order.total, 'NPR')}
                          <span className="mt-0.5 block text-xs font-normal text-muted">
                            {paymentMethodLabel(order.paymentMethod)} · Payment{' '}
                            {paymentStatusLabel(order.paymentStatus).toLowerCase()}
                          </span>
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                          {cancellable ? (
                            <Button
                              type="button"
                              variant="danger"
                              size="sm"
                              onClick={() => {
                                setCancelError('')
                                setCancelTarget(order)
                              }}
                            >
                              Cancel Order
                            </Button>
                          ) : null}
                          <Button
                            as={Link}
                            to={`/orders/${order._id}#order-progress`}
                            variant="secondary"
                            size="sm"
                          >
                            <Truck className="h-3.5 w-3.5" aria-hidden="true" /> Track Order
                          </Button>
                          <Button as={Link} to={`/orders/${order._id}`} size="sm">
                            View Details <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </div>

        <CancelOrderDialog
          key={cancelTarget?._id ?? 'closed'}
          order={cancelTarget}
          busy={cancelling}
          error={cancelError}
          onClose={() => {
            if (!cancelling) setCancelTarget(null)
          }}
          onConfirm={handleCancel}
        />
      </Container>
    </div>
  )
}
