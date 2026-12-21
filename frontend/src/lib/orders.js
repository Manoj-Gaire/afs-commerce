export const ORDER_STATUSES = [
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'out_for_delivery',
  'delivered',
  'cancelled',
]

// Fulfilment timeline shown to customers (cancelled orders are handled
// separately by the timeline component).
export const ORDER_TIMELINE = [
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'out_for_delivery',
  'delivered',
]

export const ORDER_TIMELINE_META = {
  pending: { label: 'Order Placed', hint: 'Order successfully received' },
  confirmed: { label: 'Confirmed', hint: 'Admin has confirmed the order' },
  processing: { label: 'Processing', hint: 'Order is being prepared' },
  shipped: { label: 'Shipped', hint: 'Order has been dispatched' },
  out_for_delivery: { label: 'Out for Delivery', hint: 'With the delivery service' },
  delivered: { label: 'Delivered', hint: 'Customer has received the order' },
}

// Recommended fulfilment order. Admins can jump directly to any status from
// the dashboard; these rules are used by the customer UI to decide whether an
// order can still be cancelled (any non-terminal status).
export const ORDER_STATUS_TRANSITIONS = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['out_for_delivery', 'cancelled'],
  out_for_delivery: ['delivered', 'cancelled'],
  delivered: [],
  cancelled: [],
}

export const ORDER_STATUS_ACTIONS = {
  pending: 'Move to Pending',
  confirmed: 'Confirm Order',
  processing: 'Mark as Processing',
  shipped: 'Mark as Shipped',
  out_for_delivery: 'Mark as Out for Delivery',
  delivered: 'Mark as Delivered',
  cancelled: 'Cancel Order',
}

export function getNextOrderStatuses(status) {
  return ORDER_STATUS_TRANSITIONS[status] ?? []
}

export function isTerminalOrderStatus(status) {
  return getNextOrderStatuses(status).length === 0
}

// Customers can cancel while the existing transition rules allow it
// (any non-terminal status).
export function canCancelOrder(status) {
  return getNextOrderStatuses(status).includes('cancelled')
}

export const STATUS_STYLES = {
  pending: 'bg-amber-50 text-amber-700',
  confirmed: 'bg-sky-50 text-sky-700',
  processing: 'bg-indigo-50 text-indigo-700',
  shipped: 'bg-bronze-soft text-bronze-dark',
  out_for_delivery: 'bg-violet-50 text-violet-700',
  delivered: 'bg-emerald-50 text-emerald-700',
  cancelled: 'bg-red-50 text-red-700',
}

export const PAYMENT_STATUS_STYLES = {
  pending: 'bg-amber-50 text-amber-700',
  paid: 'bg-emerald-50 text-emerald-700',
  failed: 'bg-red-50 text-red-700',
  refunded: 'bg-sky-50 text-sky-700',
}

const STATUS_LABELS = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  processing: 'Processing',
  shipped: 'Shipped',
  out_for_delivery: 'Out for Delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
}

export function statusLabel(status) {
  if (!status) return ''
  if (STATUS_LABELS[status]) return STATUS_LABELS[status]
  return String(status)
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

export function paymentStatusLabel(status) {
  if (!status) return 'Pending'
  return status.charAt(0).toUpperCase() + status.slice(1)
}

export function paymentMethodLabel(method) {
  if (!method) return 'Cash on Delivery (COD)'
  if (method === 'cod') return 'Cash on Delivery (COD)'
  return String(method).toUpperCase()
}

export function shortOrderId(id) {
  return String(id ?? '').slice(-6).toUpperCase()
}

// Prefer the human-readable order number (e.g. AFS-20261221-1A2B3C4D) and fall
// back to the MongoDB id suffix for legacy orders saved without one.
export function orderDisplayId(order) {
  if (!order) return ''
  return order.orderNumber || order.orderId || `#${shortOrderId(order._id)}`
}

export function formatOrderDate(value) {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export function formatOrderDateTime(value) {
  if (!value) return '—'
  const date = new Date(value)
  return `${date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })}, ${date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`
}

/**
 * Normalise an order's statusHistory into chronological order, synthesising a
 * minimal history for legacy orders that were saved before statusHistory
 * existed.
 */
export function getStatusHistory(order) {
  const raw = Array.isArray(order?.statusHistory) ? order.statusHistory : []
  if (raw.length > 0) {
    const history = [...raw].sort(
      (a, b) => new Date(a.updatedAt ?? 0).getTime() - new Date(b.updatedAt ?? 0).getTime(),
    )
    // If the order status was changed directly in the database (for example
    // through MongoDB Compass), statusHistory may not contain the current
    // status yet. Append a synthetic entry so tracking stays accurate.
    const last = history[history.length - 1]
    if (order?.status && last?.status !== order.status) {
      const updatedAt = order.updatedAt ?? order.createdAt ?? new Date().toISOString()
      const lastTime = last?.updatedAt ? new Date(last.updatedAt).getTime() : 0
      const stamp = lastTime > new Date(updatedAt).getTime() ? last.updatedAt : updatedAt
      history.push({
        status: order.status,
        updatedAt: stamp,
        updatedBy: 'system',
        note: `Status updated to ${statusLabel(order.status)}.`,
      })
    }
    return history
  }
  const history = []
  if (order?.createdAt) {
    history.push({
      status: 'pending',
      updatedAt: order.createdAt,
      updatedBy: 'system',
      note: 'Order placed.',
    })
  }
  if (order?.status && order.status !== 'pending') {
    history.push({
      status: order.status,
      updatedAt: order.updatedAt ?? order.createdAt,
      updatedBy: 'system',
      note: '',
    })
  }
  return history
}

/** Latest statusHistory entry for a given status, or null. */
export function getStatusHistoryEntry(order, status) {
  const history = getStatusHistory(order)
  for (let index = history.length - 1; index >= 0; index -= 1) {
    if (history[index].status === status) return history[index]
  }
  return null
}

export function updatedByLabel(value) {
  if (value === 'admin') return 'Admin'
  if (value === 'customer') return 'Customer'
  return 'System'
}
