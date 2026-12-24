import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { cn } from '../lib/cn'

export default function CategoryCard({ category, className }) {
  return (
    <Link
      to={`/shop?category=${category.key}`}
      className={cn(
        'group relative block aspect-[4/5] overflow-hidden rounded-2xl border border-line bg-paper shadow-soft transition-all duration-300 hover:-translate-y-1 hover:shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze/60 focus-visible:ring-offset-2',
        className,
      )}
    >
      <img
        src={category.image}
        alt={category.label}
        loading="lazy"
        className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.07]"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-ink/90 via-ink/25 to-ink/5 transition-opacity duration-300 group-hover:from-ink/95" />
      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4 sm:p-5">
        <div>
          <span className="mb-1.5 block h-px w-6 bg-bronze-light" aria-hidden="true" />
          <h3 className="font-display text-lg leading-tight tracking-tight text-white sm:text-xl">
            {category.label}
          </h3>
          <span className="mt-1.5 inline-flex items-center gap-1 text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-bronze-light">
            Shop now
          </span>
        </div>
        <span
          aria-hidden="true"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white backdrop-blur-sm transition-all duration-300 group-hover:border-bronze group-hover:bg-bronze"
        >
          <ArrowUpRight className="h-4 w-4" />
        </span>
      </div>
    </Link>
  )
}
