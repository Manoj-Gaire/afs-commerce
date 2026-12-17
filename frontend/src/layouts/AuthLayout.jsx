import { Outlet } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'
import Logo from '../components/layout/Logo'

export default function AuthLayout() {
  const year = new Date().getFullYear()

  return (
    <div className="min-h-screen bg-canvas lg:grid lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-ink p-10 text-white lg:flex xl:p-14">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 top-1/4 h-80 w-80 rounded-full bg-bronze/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-20 bottom-10 h-64 w-64 rounded-full bg-bronze/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-10 bottom-0 h-px bg-gradient-to-r from-transparent via-bronze/60 to-transparent"
        />

        <div className="relative">
          <Logo tone="light" size="lg" to="/" />
        </div>

        <div className="relative max-w-md">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-bronze">
            Private client access
          </p>
          <h2 className="mt-5 font-display text-4xl leading-tight tracking-tight text-white xl:text-5xl">
            Considered essentials for modern living.
          </h2>
          <p className="mt-5 text-sm leading-relaxed text-white/60">
            Sign in to reach your AFS Commerce account, revisit saved pieces, and pick up
            where you left off.
          </p>
        </div>

        <div className="relative flex items-center gap-2 text-xs text-white/50">
          <ShieldCheck className="h-4 w-4 text-bronze" aria-hidden="true" />
          Secure account access
        </div>
      </aside>

      <div className="flex min-h-screen flex-col">
        <div className="flex items-center border-b border-line px-4 py-4 sm:px-6 lg:hidden">
          <Logo to="/" />
        </div>

        <div className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6">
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
