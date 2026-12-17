import { Link } from 'react-router-dom'
import { cn } from '../../lib/cn'

const sizes = {
  sm: { brand: 'text-xl', name: 'text-[0.55rem]', gap: 'gap-2', rule: 'h-3.5' },
  md: { brand: 'text-2xl', name: 'text-[0.62rem]', gap: 'gap-2.5', rule: 'h-4' },
  lg: { brand: 'text-3xl', name: 'text-xs', gap: 'gap-3', rule: 'h-5' },
}

export default function Logo({ size = 'md', tone = 'dark', to = '/', className, onClick }) {
  const scale = sizes[size] ?? sizes.md
  const light = tone === 'light'

  return (
    <Link
      to={to}
      onClick={onClick}
      aria-label="AFS Commerce home"
      className={cn('group inline-flex items-center', scale.gap, className)}
    >
      <span
        className={cn(
          'font-display font-semibold leading-none tracking-tight',
          light ? 'text-white' : 'text-ink',
          scale.brand,
        )}
      >
        AFS
      </span>
      <span
        className={cn('w-px', light ? 'bg-bronze' : 'bg-bronze/60', scale.rule)}
        aria-hidden="true"
      />
      <span
        className={cn(
          'font-sans font-medium uppercase tracking-[0.34em] transition-colors',
          light ? 'text-white/70 group-hover:text-white' : 'text-muted group-hover:text-ink',
          scale.name,
        )}
      >
        Commerce
      </span>
    </Link>
  )
}
