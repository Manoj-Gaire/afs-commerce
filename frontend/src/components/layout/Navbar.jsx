import { Link, useLocation } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { cn } from '../../lib/cn'
import { navItems } from '../../lib/navigation'

function isItemActive(item, location) {
  const [itemPath, itemQuery = ''] = item.to.split('?')
  if (location.pathname !== itemPath) return false
  if (item.end) return true
  if (!itemQuery) return true
  const itemParams = new URLSearchParams(itemQuery)
  const currentParams = new URLSearchParams(location.search)
  for (const [key, value] of itemParams.entries()) {
    if (currentParams.get(key) !== value) return false
  }
  return true
}

export default function Navbar({ orientation = 'horizontal', onNavigate, className }) {
  const vertical = orientation === 'vertical'
  const location = useLocation()

  return (
    <nav aria-label="Primary" className={className}>
      <ul className={cn(vertical ? 'flex flex-col gap-0.5' : 'flex items-center gap-7 xl:gap-9')}>
        {navItems.map((item) => {
          const active = isItemActive(item, location)
          return (
            <li key={item.to}>
              <Link
                to={item.to}
                end={item.end}
                onClick={onNavigate}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'group relative inline-flex items-center font-semibold transition-colors focus-visible:outline-none',
                  vertical
                    ? cn(
                        'w-full justify-between rounded-xl px-3.5 py-3 text-[0.95rem] tracking-[0.01em]',
                        active
                          ? 'bg-bronze-soft text-ink'
                          : 'text-ink/70 hover:bg-ink/[0.04] hover:text-ink',
                      )
                    : cn(
                        'py-2 text-[0.7rem] uppercase tracking-[0.19em]',
                        active ? 'text-ink' : 'text-ink/60 hover:text-ink',
                        "after:absolute after:-bottom-0.5 after:left-0 after:h-[2px] after:w-full after:origin-left after:scale-x-0 after:rounded-full after:bg-bronze after:transition-transform after:duration-300 after:content-[''] group-hover:after:scale-x-100",
                        active && 'after:scale-x-100',
                      ),
                )}
              >
                {item.label}
                {vertical ? (
                  <ArrowUpRight
                    className={cn(
                      'h-4 w-4 transition-opacity',
                      active ? 'text-bronze-dark opacity-100' : 'opacity-0',
                    )}
                    aria-hidden="true"
                  />
                ) : null}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
