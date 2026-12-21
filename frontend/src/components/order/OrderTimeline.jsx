import { Check, XCircle } from 'lucide-react'
import { cn } from '../../lib/cn'
import {
  ORDER_TIMELINE,
  ORDER_TIMELINE_META,
  formatOrderDateTime,
  getStatusHistory,
  getStatusHistoryEntry,
  updatedByLabel,
} from '../../lib/orders'

function formatStamp(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/**
 * Customer-facing fulfilment timeline:
 * Order Placed -> Confirmed -> Processing -> Shipped -> Out for Delivery -> Delivered.
 *
 * Completed steps show the timestamp recorded in the order's statusHistory.
 * Cancelled orders show a cancellation banner and mark the milestones that
 * were reached before cancellation.
 */
export default function OrderTimeline({ order, className }) {
  if (!order) return null

  const cancelled = order.status === 'cancelled'
  const activeIndex = ORDER_TIMELINE.indexOf(order.status)
  const history = getStatusHistory(order)
  const reachedStatuses = new Set(history.map((entry) => entry.status))
  const cancellationEntry = cancelled
    ? getStatusHistoryEntry(order, 'cancelled')
    : null

  const isDone = (step, index) => {
    if (cancelled) {
      return reachedStatuses.has(step) || (activeIndex >= 0 && index < activeIndex)
    }
    return activeIndex >= 0 && index <= activeIndex
  }
  const isCurrent = (step, index) =>
    !cancelled && activeIndex >= 0 && index === activeIndex
  const isLineDone = (index) => {
    const nextStep = ORDER_TIMELINE[index + 1]
    if (cancelled) return reachedStatuses.has(nextStep) || isDone(nextStep, index + 1)
    return activeIndex >= 0 && index < activeIndex
  }

  return (
    <div className={className}>
      {cancelled ? (
        <div className="mb-6 rounded-xl border border-red-200 bg-red-50/70 p-5">
          <div className="flex items-start gap-3">
            <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" aria-hidden="true" />
            <div>
              <p className="font-semibold text-red-700">Order cancelled</p>
              <p className="mt-1 text-sm leading-relaxed text-red-700/80">
                This order was cancelled and will not be delivered. Any reserved stock has been
                returned to the store.
              </p>
              {cancellationEntry ? (
                <p className="mt-2 text-xs text-red-700/75">
                  Cancelled {formatOrderDateTime(cancellationEntry.updatedAt)}
                  {cancellationEntry.updatedBy
                    ? ` · by ${updatedByLabel(cancellationEntry.updatedBy)}`
                    : ''}
                  {cancellationEntry.note ? ` · ${cancellationEntry.note}` : ''}
                </p>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-6 lg:gap-2">
        {ORDER_TIMELINE.map((step, index) => {
          const done = isDone(step, index)
          const current = isCurrent(step, index)
          const meta = ORDER_TIMELINE_META[step]
          const entry = done ? getStatusHistoryEntry(order, step) : null
          const stamp = entry ? formatStamp(entry.updatedAt) : ''

          return (
            <li
              key={step}
              className="relative flex items-start gap-3 lg:flex-col lg:items-center lg:text-center"
              aria-current={current ? 'step' : undefined}
            >
              {index < ORDER_TIMELINE.length - 1 ? (
                <span
                  aria-hidden="true"
                  className={cn(
                    'absolute left-1/2 top-4 hidden h-[2px] w-full lg:block',
                    isLineDone(index) ? 'bg-bronze' : 'bg-line',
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
                  cancelled && !done && 'border-red-200 text-red-300',
                )}
              >
                {done ? <Check className="h-4 w-4" aria-hidden="true" /> : index + 1}
              </span>
              <span className={cn('min-w-0 lg:mt-2', done ? 'text-ink' : 'text-muted')}>
                <span className="block text-sm font-semibold leading-snug">{meta.label}</span>
                <span className="block text-xs leading-relaxed text-muted">{meta.hint}</span>
                {stamp ? (
                  <span className="mt-1 block text-[0.68rem] font-medium text-ink/60">{stamp}</span>
                ) : null}
                {current ? (
                  <span className="mt-1.5 inline-block rounded-full bg-bronze-soft px-2 py-0.5 text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-bronze-dark">
                    Current status
                  </span>
                ) : null}
              </span>
            </li>
          )
        })}
      </ol>

      {cancelled && history.length > 0 ? (
        <p className="mt-5 border-t border-line pt-4 text-xs text-muted">
          Order placed {formatOrderDateTime(order.createdAt)} · Cancelled{' '}
          {formatOrderDateTime(cancellationEntry?.updatedAt ?? order.updatedAt)}
        </p>
      ) : null}
    </div>
  )
}
