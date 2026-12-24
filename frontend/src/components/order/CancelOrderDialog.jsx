import { useEffect, useState } from 'react'
import { Loader2, X, XCircle } from 'lucide-react'
import Button from '../ui/Button'
import ErrorMessage from '../ui/ErrorMessage'
import { orderDisplayId } from '../../lib/orders'

/**
 * Confirmation dialog used by the customer order history and order details
 * pages before cancelling an eligible order. Mount it with a `key` per order
 * (or only while open) so the optional reason resets for each order.
 */
export default function CancelOrderDialog({ order, busy = false, error = '', onClose, onConfirm }) {
  const [reason, setReason] = useState('')

  useEffect(() => {
    if (!order) return undefined
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !busy) onClose?.()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [order, busy, onClose])

  if (!order) return null

  const handleSubmit = (event) => {
    event.preventDefault()
    if (busy) return
    onConfirm(reason.trim())
  }

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-ink/55 p-4 backdrop-blur-sm"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="cancel-order-title"
      aria-describedby="cancel-order-description"
      onClick={(event) => {
        if (event.target === event.currentTarget && !busy) onClose?.()
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="animate-scale-in relative w-full max-w-md rounded-3xl border border-line bg-paper p-6 shadow-lift sm:p-7"
      >
        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          aria-label="Close dialog"
          className="absolute right-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-full text-muted transition-colors hover:bg-ink/5 hover:text-ink disabled:opacity-50"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="flex items-start gap-3.5 pr-6">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-red-50 text-red-600">
            <XCircle className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 id="cancel-order-title" className="font-display text-2xl tracking-tight text-ink">
              Cancel this order?
            </h2>
            <p id="cancel-order-description" className="mt-2 text-sm leading-relaxed text-ink/70">
              Order <span className="font-semibold text-ink">{orderDisplayId(order)}</span> will be
              cancelled and its items returned to stock. This cannot be undone.
            </p>
          </div>
        </div>

        {error ? (
          <div className="mt-4">
            <ErrorMessage title="Could not cancel order" message={error} />
          </div>
        ) : null}

        <div className="mt-5">
          <label
            htmlFor="cancel-order-reason"
            className="mb-1.5 block text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-ink/65"
          >
            Reason <span className="font-normal normal-case tracking-normal text-muted">(optional)</span>
          </label>
          <textarea
            id="cancel-order-reason"
            rows={3}
            maxLength={500}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Tell us why you are cancelling (optional)"
            className="w-full resize-y rounded-xl border border-line bg-paper px-3.5 py-3 text-sm text-ink placeholder:text-muted/60 transition-all focus:border-bronze focus:outline-none focus:ring-4 focus:ring-bronze/15"
          />
        </div>

        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>
            Keep Order
          </Button>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-red-600 px-6 text-sm font-semibold text-white shadow-[0_10px_24px_-14px_rgba(220,38,38,0.9)] transition-all hover:bg-red-700 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50"
          >
            {busy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Cancelling…
              </>
            ) : (
              'Cancel Order'
            )}
          </button>
        </div>
      </form>
    </div>
  )
}
