import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { cn } from '../lib/cn'

export default function CategoryCard({ category, className }) {
  return (
    <Link
      to={`/shop?category=${category.key}`}
      className={cn(
        'group relative block overflow-hidden rounded-xl border border-line bg-paper aspect-[4/5]',
        className,
      )}
    >
      <img
        src={category.image}
        alt={category.label}
        loading="lazy"
        className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.05]"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/20 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 p-4">
        <h3 className="font-display text-lg leading-tight text-white sm:text-xl">
          {category.label}
        </h3>
        <span className="mt-1.5 inline-flex items-center gap-1 text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-bronze-soft">
          Shop now
          <ArrowRight
            className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </span>
      </div>
    </Link>
  )
}
