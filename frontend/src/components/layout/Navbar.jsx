import { NavLink } from 'react-router-dom'
import { cn } from '../../lib/cn'
import { navItems } from '../../lib/navigation'

export default function Navbar({ orientation = 'horizontal', onNavigate, className }) {
  const vertical = orientation === 'vertical'

  return (
    <nav aria-label="Primary" className={className}>
      <ul className={cn(vertical ? 'flex flex-col' : 'flex items-center gap-8')}>
        {navItems.map((item) => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              end={item.end}
              onClick={onNavigate}
              className={({ isActive }) => {
                const isExactActive = isActive && item.end
                const isPartialActive = isActive && !item.end
                return cn(
                  'relative inline-flex items-center font-medium tracking-wide text-ink/70 transition-colors hover:text-ink focus-visible:text-ink focus-visible:outline-none',
                  vertical ? 'w-full py-3 text-base' : 'py-2 text-sm uppercase tracking-[0.16em]',
                  "after:absolute after:bottom-0 after:left-0 after:h-px after:w-full after:origin-left after:scale-x-0 after:bg-bronze after:transition-transform after:duration-300 after:content-[''] hover:after:scale-x-100",
                  isExactActive && 'text-ink after:scale-x-100',
                  isPartialActive && !isExactActive && 'text-ink/60'
                )
              }}
            >
              {item.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
