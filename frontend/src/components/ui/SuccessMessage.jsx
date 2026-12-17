import { CheckCircle2 } from 'lucide-react'
import { cn } from '../../lib/cn'

export default function SuccessMessage({ title = 'Success', message, className }) {
  return (
    <div
      role="status"
      className={cn(
        'flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-800',
        className,
      )}
    >
      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
      <div>
        <p className="text-sm font-semibold">{title}</p>
        {message ? <p className="mt-1 text-sm text-emerald-700">{message}</p> : null}
      </div>
    </div>
  )
}
