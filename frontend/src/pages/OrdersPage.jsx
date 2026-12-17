import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowRight, CheckCircle2, Package } from 'lucide-react'
import Container from '../components/ui/Container'
import SectionHeading from '../components/ui/SectionHeading'
import Button from '../components/ui/Button'
import EmptyState from '../components/ui/EmptyState'
import ErrorMessage from '../components/ui/ErrorMessage'
import LoadingSpinner from '../components/ui/LoadingSpinner'
import SuccessMessage from '../components/ui/SuccessMessage'
import { formatPrice } from '../lib/format'
import { cn } from '../lib/cn'
import {
  STATUS_STYLES,
  formatOrderDate,
  paymentStatusLabel,
  shortOrderId,
  statusLabel,
} from '../lib/orders'
import { getMyOrders } from '../services/orderService'

export default function OrdersPage() {
  const location = useLocation()
  const placed = location.state?.orderPlaced
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadOrders = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setOrders(await getMyOrders())
    } catch (loadError) {
      setError(loadError?.message || 'Unable to load your orders right now.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadOrders()
  }, [loadOrders])

  return (
    <Container className="py-12 sm:py-16">
      <SectionHeading
        eyebrow="Orders"
        title="Order History"
        description="Track your purchases and review your order details."
      />

      {placed ? (
        <SuccessMessage
          className="mt-8"
          title="Order placed successfully"
          message="Thank you for shopping with AFS Commerce. Your order is being prepared for cash-on-delivery dispatch."
        />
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
          <div className="space-y-4">
            {orders.map((order) => {
              const itemCount = (order.items ?? []).reduce(
                (sum, item) => sum + (item.quantity ?? 0),
                0,
              )
              return (
                <article
                  key={order._id}
                  className="rounded-xl border border-line bg-paper p-5 sm:p-6"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="font-display text-lg text-ink">
                        Order #{shortOrderId(order._id)}
                      </h2>
                      <p className="text-xs text-muted">
                        Placed {formatOrderDate(order.createdAt)} · {itemCount}{' '}
                        {itemCount === 1 ? 'item' : 'items'}
                      </p>
                      <p className="mt-1 font-mono text-[0.68rem] text-muted/80">{order._id}</p>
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

                  <ul className="mt-4 flex flex-wrap gap-3">
                    {(order.items ?? []).map((item, index) => (
                      <li
                        key={`${item.product}-${index}`}
                        className="flex items-center gap-2.5 rounded-lg border border-line bg-canvas/60 py-2 pl-2 pr-3"
                      >
                        {item.image ? (
                          <img
                            src={item.image}
                            alt=""
                            className="h-10 w-9 rounded-md object-cover"
                            loading="lazy"
                          />
                        ) : (
                          <span className="flex h-10 w-9 items-center justify-center rounded-md bg-line/60">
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
                              {[item.selectedSize ? `Size: ${item.selectedSize}` : '',
                                item.selectedColor ? `Colour: ${item.selectedColor}` : '']
                                .filter(Boolean)
                                .join(' · ')}
                            </span>
                          ) : null}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 text-sm">
                    <p className="text-muted">
                      {order.shippingAddress
                        ? [
                            order.shippingAddress.address,
                            order.shippingAddress.city,
                            order.shippingAddress.country,
                          ]
                            .filter(Boolean)
                            .join(', ')
                        : '—'}
                    </p>
                    <div className="flex flex-wrap items-center gap-3">
                      <p className="text-right font-semibold text-ink">
                        Total: {formatPrice(order.total, 'NPR')}
                        <span className="ml-2 block text-xs font-normal text-muted sm:inline">
                          Cash on delivery · {paymentStatusLabel(order.paymentStatus)}
                        </span>
                      </p>
                      <Button
                        as={Link}
                        to={`/orders/${order._id}`}
                        variant="secondary"
                        size="sm"
                      >
                        View Details <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </div>
    </Container>
  )
}
