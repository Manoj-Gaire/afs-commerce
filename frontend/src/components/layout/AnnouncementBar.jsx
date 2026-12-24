import { Sparkles, Truck } from 'lucide-react'
import Container from '../ui/Container'

export default function AnnouncementBar({
  message = 'Free delivery on orders over NPR 5,000 · Seasonal sale now on',
}) {
  return (
    <div className="relative overflow-hidden bg-ink text-white">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(176,133,76,0.28),transparent_65%)]"
      />
      <Container className="relative flex min-h-9 items-center justify-between gap-4 py-2">
        <p className="mx-auto inline-flex items-center gap-2 text-center text-[0.64rem] font-medium uppercase tracking-[0.2em] text-white/85 sm:text-[0.68rem] sm:tracking-[0.24em]">
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-bronze-light" aria-hidden="true" />
          {message}
        </p>
        <span className="hidden shrink-0 items-center gap-1.5 text-[0.64rem] font-medium uppercase tracking-[0.18em] text-white/55 lg:inline-flex">
          <Truck className="h-3.5 w-3.5 text-bronze-light" aria-hidden="true" />
          Cash on delivery across Nepal
        </span>
      </Container>
    </div>
  )
}
