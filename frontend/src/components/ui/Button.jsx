import { cn } from '../../lib/cn'

const base =
  'group/btn inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold tracking-[0.01em] transition-all duration-200 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze/60 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:pointer-events-none disabled:opacity-50'

const variants = {
  primary:
    'bg-ink text-white shadow-[0_10px_24px_-14px_rgba(22,19,15,0.9)] hover:bg-ink-soft hover:shadow-[0_14px_28px_-14px_rgba(22,19,15,0.75)]',
  secondary:
    'border border-ink/15 bg-paper text-ink shadow-[0_1px_2px_rgba(22,19,15,0.04)] hover:border-ink hover:bg-ink hover:text-white',
  bronze:
    'bg-bronze text-white shadow-[0_10px_24px_-14px_rgba(176,133,76,0.9)] hover:bg-bronze-dark',
  outline:
    'border border-line-strong bg-transparent text-ink hover:border-bronze hover:bg-bronze-soft/50 hover:text-bronze-dark',
  ghost: 'bg-transparent text-ink/80 hover:bg-ink/[0.06] hover:text-ink',
  danger:
    'border border-red-200 bg-red-50 text-red-700 hover:border-red-300 hover:bg-red-100',
  light:
    'bg-white text-ink shadow-[0_10px_30px_-16px_rgba(0,0,0,0.8)] hover:bg-bronze-soft',
  'light-outline':
    'border border-white/35 bg-white/5 text-white backdrop-blur-sm hover:border-white hover:bg-white hover:text-ink',
}

const sizes = {
  sm: 'h-9 px-4 text-[0.7rem] uppercase tracking-[0.14em]',
  md: 'h-11 px-6 text-sm',
  lg: 'h-12 px-8 text-[0.78rem] uppercase tracking-[0.16em]',
}

export default function Button({
  as: Tag = 'button',
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  className,
  type,
  children,
  ...props
}) {
  return (
    <Tag
      type={Tag === 'button' ? (type ?? 'button') : undefined}
      className={cn(
        base,
        variants[variant] ?? variants.primary,
        sizes[size] ?? sizes.md,
        fullWidth && 'w-full',
        className,
      )}
      {...props}
    >
      {children}
    </Tag>
  )
}
