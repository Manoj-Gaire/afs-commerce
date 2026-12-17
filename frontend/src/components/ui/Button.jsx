import { cn } from '../../lib/cn'

const base =
  'inline-flex items-center justify-center gap-2 whitespace-nowrap font-medium tracking-wide transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze/60 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:pointer-events-none disabled:opacity-50'

const variants = {
  primary: 'bg-ink text-white hover:bg-ink-soft',
  secondary: 'border border-ink/80 bg-transparent text-ink hover:bg-ink hover:text-white',
  bronze: 'bg-bronze text-white hover:bg-bronze-dark',
  outline: 'border border-line-strong bg-paper text-ink hover:border-ink/60',
  ghost: 'bg-transparent text-ink hover:bg-ink/5',
}

const sizes = {
  sm: 'h-9 px-4 text-xs uppercase tracking-[0.14em]',
  md: 'h-11 px-6 text-sm',
  lg: 'h-12 px-8 text-sm uppercase tracking-[0.12em]',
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
      className={cn(base, variants[variant], sizes[size], fullWidth && 'w-full', className)}
      {...props}
    >
      {children}
    </Tag>
  )
}
