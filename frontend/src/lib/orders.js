export const ORDER_STATUSES = [
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
]

export const ORDER_TIMELINE = ['pending', 'confirmed', 'processing', 'shipped', 'delivered']

// Mirrors the backend transition rules so the admin UI only offers valid next
// statuses. Delivered and cancelled are terminal.
export const ORDER_STATUS_TRANSITIONS = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered', 'cancelled'],
  delivered: [],
  cancelled: [],
}

export function getNextOrderStatuses(status) {
  return ORDER_STATUS_TRANSITIONS[status] ?? []
}

export function isTerminalOrderStatus(status) {
  return getNextOrderStatuses(status).length === 0
}

export const STATUS_STYLES = {
  pending: 'bg-amber-50 text-amber-700',
  confirmed: 'bg-sky-50 text-sky-700',
  processing: 'bg-indigo-50 text-indigo-700',
  shipped: 'bg-bronze-soft text-bronze-dark',
  delivered: 'bg-emerald-50 text-emerald-700',
  cancelled: 'bg-red-50 text-red-700',
}

export const PAYMENT_STATUS_STYLES = {
  pending: 'bg-amber-50 text-amber-700',
  paid: 'bg-emerald-50 text-emerald-700',
  failed: 'bg-red-50 text-red-700',
  refunded: 'bg-sky-50 text-sky-700',
}

export function statusLabel(status) {
  if (!status) return ''
  return status.charAt(0).toUpperCase() + status.slice(1)
}

export function paymentStatusLabel(status) {
  if (!status) return 'Pending'
  return status.charAt(0).toUpperCase() + status.slice(1)
}

export function shortOrderId(id) {
  return String(id ?? '').slice(-6).toUpperCase()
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
