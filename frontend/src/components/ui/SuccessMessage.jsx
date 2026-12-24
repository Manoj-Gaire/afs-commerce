import { CheckCircle2 } from 'lucide-react'
import { cn } from '../../lib/cn'

export default function SuccessMessage({ title = 'Success', message, className }) {
  return (
    <div
      role="status"
      className={cn(
        'flex items-start gap-3 rounded-2xl border border-emerald-200/80 bg-emerald-50/80 p-4 text-emerald-900 shadow-[inset_0_1px_0_rgba(255,255,255,0.5)]',
        className,
      )}
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
        <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
      </span>
      <div>
        <p className="text-sm font-semibold">{title}</p>
        {message ? <p className="mt-0.5 text-sm leading-relaxed text-emerald-800/90">{message}</p> : null}
      </div>
    </div>
  )
}
