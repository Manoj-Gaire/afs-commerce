import { Loader2 } from 'lucide-react'
import { cn } from '../../lib/cn'

const sizes = {
  sm: 'h-4 w-4',
  md: 'h-6 w-6',
  lg: 'h-9 w-9',
}

export default function LoadingSpinner({
  size = 'md',
  label = 'Loading',
  showLabel = false,
  className,
}) {
  return (
    <span
      role="status"
      aria-live="polite"
      className={cn('inline-flex items-center gap-2 text-muted', className)}
    >
      <Loader2 className={cn('animate-spin', sizes[size])} aria-hidden="true" />
      <span className={showLabel ? 'text-sm' : 'sr-only'}>{label}</span>
    </span>
  )
}
