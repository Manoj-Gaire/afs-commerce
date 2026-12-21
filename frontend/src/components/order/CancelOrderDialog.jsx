import { useState } from 'react'
import { Loader2, XCircle } from 'lucide-react'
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

  if (!order) return null

  const handleSubmit = (event) => {
    event.preventDefault()
    if (busy) return
    onConfirm(reason.trim())
  }

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-ink/50 p-4 backdrop-blur-sm"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="cancel-order-title"
      aria-describedby="cancel-order-description"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl border border-line bg-paper p-6 shadow-2xl sm:p-7"
      >
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600">
            <XCircle className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 id="cancel-order-title" className="font-display text-xl text-ink">
              Cancel this order?
            </h2>
            <p id="cancel-order-description" className="mt-2 text-sm leading-relaxed text-ink/75">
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
            className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-ink/70"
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
            className="w-full resize-y rounded-xl border border-line bg-paper px-3 py-2.5 text-sm text-ink placeholder:text-muted/70 focus:outline-none focus:ring-2 focus:ring-bronze/25"
          />
        </div>

        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>
            Keep Order
          </Button>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-red-600 px-6 text-sm font-medium text-white transition-colors hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50"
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
