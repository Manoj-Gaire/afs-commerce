import { Outlet } from 'react-router-dom'
import { Heart, ShieldCheck, Truck } from 'lucide-react'
import Logo from '../components/layout/Logo'

const highlights = [
  { icon: ShieldCheck, label: 'Secure, httpOnly session protection' },
  { icon: Truck, label: 'Cash on delivery across Nepal' },
  { icon: Heart, label: 'Saved wishlist and order tracking' },
]

export default function AuthLayout() {
  const year = new Date().getFullYear()

  return (
    <div className="min-h-screen bg-canvas lg:grid lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-ink p-10 text-white lg:flex xl:p-14">
        <img
          src="https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1400&h=1600&fit=crop"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover object-center opacity-30"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-br from-ink via-ink/85 to-ink/55"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 top-1/4 h-96 w-96 rounded-full bg-bronze/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-20 bottom-10 h-72 w-72 rounded-full bg-bronze/10 blur-3xl"
        />

        <div className="relative">
          <Logo tone="light" size="lg" to="/" />
        </div>

        <div className="relative max-w-lg">
          <span className="eyebrow text-bronze-light">Private client access</span>
          <h2 className="mt-5 font-display text-4xl font-medium leading-[1.1] tracking-tight text-white xl:text-5xl">
            Considered essentials for <span className="italic text-bronze-light">modern living.</span>
          </h2>
          <p className="mt-5 max-w-md text-sm leading-relaxed text-white/60">
            Sign in to reach your AFS Commerce account, revisit saved pieces, track orders, and
            pick up where you left off.
          </p>

          <ul className="mt-8 space-y-3">
            {highlights.map((item) => (
              <li key={item.label} className="flex items-center gap-3 text-sm text-white/70">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-bronze/30 bg-bronze/10 text-bronze-light">
                  <item.icon className="h-4 w-4" aria-hidden="true" />
                </span>
                {item.label}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative flex items-center gap-2 text-xs text-white/45">
          <ShieldCheck className="h-4 w-4 text-bronze-light" aria-hidden="true" />
          Secure account access · AFS Commerce Nepal
        </div>
      </aside>

      <div className="flex min-h-screen flex-col">
        <div className="flex items-center justify-between border-b border-line/70 px-4 py-4 sm:px-6 lg:hidden">
          <Logo to="/" />
          <span className="text-[0.62rem] font-semibold uppercase tracking-[0.2em] text-muted">
            Secure access
          </span>
        </div>

        <div className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6 sm:py-14">
          <div className="w-full max-w-md">
            <Outlet />
          </div>
        </div>

        <p className="px-4 pb-6 text-center text-xs text-muted sm:px-6">
          &copy; {year} AFS Commerce. All rights reserved.
        </p>
      </div>
    </div>
  )
}
