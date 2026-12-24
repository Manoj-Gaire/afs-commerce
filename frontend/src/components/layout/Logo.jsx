import { Link } from 'react-router-dom'
import { cn } from '../../lib/cn'

const sizes = {
  sm: { mark: 'h-7 w-7 text-[0.8rem]', brand: 'text-lg', name: 'text-[0.5rem]', gap: 'gap-2.5' },
  md: { mark: 'h-9 w-9 text-base', brand: 'text-xl', name: 'text-[0.55rem]', gap: 'gap-3' },
  lg: { mark: 'h-11 w-11 text-xl', brand: 'text-2xl', name: 'text-[0.62rem]', gap: 'gap-3.5' },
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
        aria-hidden="true"
        className={cn(
          'relative inline-flex shrink-0 items-center justify-center rounded-[0.65rem] font-display font-semibold leading-none transition-transform duration-300 group-hover:-rotate-3',
          scale.mark,
          light
            ? 'bg-bronze text-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]'
            : 'bg-ink text-cream shadow-[0_8px_18px_-10px_rgba(22,19,15,0.8)]',
        )}
      >
        A
        <span
          className={cn(
            'absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full ring-2',
            light ? 'bg-cream ring-ink' : 'bg-bronze ring-canvas',
          )}
        />
      </span>
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            'font-display font-semibold leading-none tracking-[-0.01em]',
            light ? 'text-white' : 'text-ink',
            scale.brand,
          )}
        >
          AFS
        </span>
        <span
          className={cn(
            'mt-1 font-sans font-semibold uppercase tracking-[0.32em] transition-colors',
            light ? 'text-white/55 group-hover:text-white/80' : 'text-muted group-hover:text-ink',
            scale.name,
          )}
        >
          Commerce
        </span>
      </span>
    </Link>
  )
}
