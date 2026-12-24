import { Link } from 'react-router-dom'
import { ArrowUp, Mail, MapPin, ShieldCheck, Truck } from 'lucide-react'
import Container from '../ui/Container'
import Logo from './Logo'

// Brand icons were removed from lucide-react, so they are inlined here.
const strokeProps = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
}

function InstagramIcon({ className }) {
  return (
    <svg {...strokeProps} className={className}>
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  )
}

function FacebookIcon({ className }) {
  return (
    <svg {...strokeProps} className={className}>
      <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
    </svg>
  )
}

function XIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M18.9 2H22l-6.77 7.74L23.2 22h-6.24l-4.89-6.4L6.47 22H3.34l7.24-8.28L2.8 2h6.4l4.42 5.85L18.9 2zm-1.1 18.13h1.73L7.7 3.77H5.85L17.8 20.13z" />
    </svg>
  )
}

function YoutubeIcon({ className }) {
  return (
    <svg {...strokeProps} className={className}>
      <path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17" />
      <path d="m10 15 5-3-5-3z" />
    </svg>
  )
}

const columns = [
  {
    title: 'Shop',
    links: [
      { label: "Men's Fashion", to: '/shop?category=men' },
      { label: "Women's Fashion", to: '/shop?category=women' },
      { label: 'Shoes & Sneakers', to: '/shop?category=shoes' },
      { label: 'Bags & Accessories', to: '/shop?category=bags' },
      { label: 'Watches', to: '/shop?category=watches' },
      { label: 'Electronics', to: '/shop?category=electronics' },
      { label: 'Beauty & Lifestyle', to: '/shop?category=beauty' },
    ],
  },
  {
    title: 'Company',
    links: [
      { label: 'About AFS-Commerce', to: '/about' },
      { label: 'Contact Us', to: '/contact' },
      { label: 'New Arrivals', to: '/shop?sort=newest' },
      { label: 'Sale', to: '/shop?sale=1' },
    ],
  },
  {
    title: 'Support',
    links: [
      { label: 'Shipping Information', to: '/shipping' },
      { label: 'Returns & Exchanges', to: '/returns' },
      { label: 'Privacy Policy', to: '/privacy' },
      { label: 'Terms & Conditions', to: '/terms' },
      { label: 'My Account', to: '/account' },
      { label: 'My Orders', to: '/orders' },
    ],
  },
]

const socialLinks = [
  { label: 'Instagram', href: 'https://instagram.com', icon: InstagramIcon },
  { label: 'Facebook', href: 'https://facebook.com', icon: FacebookIcon },
  { label: 'X', href: 'https://x.com', icon: XIcon },
  { label: 'YouTube', href: 'https://youtube.com', icon: YoutubeIcon },
]

export default function Footer() {
  const year = new Date().getFullYear()

  const backToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <footer className="relative mt-auto overflow-hidden border-t border-bronze/20 bg-ink text-white">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 top-0 h-72 w-72 rounded-full bg-bronze/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 bottom-0 h-80 w-80 rounded-full bg-bronze/10 blur-3xl"
      />
      <Container className="relative py-14 sm:py-20">
        <div className="grid gap-12 md:grid-cols-3 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <Logo tone="light" size="lg" to="/" />
            <p className="mt-6 max-w-sm text-sm leading-relaxed text-white/60">
              AFS Commerce brings together quality, restraint, and design made to last.
              Considered essentials for modern living, delivered across Nepal.
            </p>

            <div className="mt-7 grid max-w-md gap-2.5 text-sm text-white/70">
              <p className="flex items-center gap-2.5">
                <MapPin className="h-4 w-4 shrink-0 text-bronze-light" aria-hidden="true" />
                Kathmandu, Nepal
              </p>
              <p className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 shrink-0 text-bronze-light" aria-hidden="true" />
                <a
                  href="mailto:support@afscommerce.com.np"
                  className="transition-colors hover:text-white"
                >
                  support@afscommerce.com.np
                </a>
              </p>
              <p className="pl-6 text-white/45">Support: Sunday–Friday, 10am–6pm NPT</p>
            </div>

            <div className="mt-7 flex gap-2.5">
              {socialLinks.map((social) => (
                <a
                  key={social.label}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white/80 transition-all duration-200 hover:border-bronze hover:bg-bronze hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze"
                  aria-label={`AFS Commerce on ${social.label}`}
                >
                  <social.icon className="h-4 w-4" aria-hidden="true" />
                </a>
              ))}
            </div>
          </div>

          {columns.map((column) => (
            <div key={column.title}>
              <h3 className="mb-5 text-[0.66rem] font-semibold uppercase tracking-[0.24em] text-bronze-light/80">
                {column.title}
              </h3>
              <ul className="space-y-3">
                {column.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      to={link.to}
                      className="text-sm text-white/65 transition-colors hover:text-white focus-visible:text-white focus-visible:outline-none"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-14 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl border border-white/10 bg-white/[0.04] px-5 py-4 text-xs text-white/60">
          <span className="inline-flex items-center gap-2">
            <Truck className="h-4 w-4 text-bronze-light" aria-hidden="true" />
            Free delivery over NPR 5,000
          </span>
          <span className="hidden h-3 w-px bg-white/15 sm:block" aria-hidden="true" />
          <span className="inline-flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-bronze-light" aria-hidden="true" />
            Cash on Delivery across Nepal
          </span>
          <span className="hidden h-3 w-px bg-white/15 sm:block" aria-hidden="true" />
          <span className="inline-flex items-center gap-2">
            <MapPin className="h-4 w-4 text-bronze-light" aria-hidden="true" />
            7-day easy returns
          </span>
        </div>

        <div className="mt-10 flex flex-col gap-5 border-t border-white/10 pt-8 text-xs text-white/45 sm:flex-row sm:items-center sm:justify-between">
          <p>© {year} AFS Commerce. All rights reserved. Prices in NPR.</p>
          <div className="flex gap-6">
            <Link to="/privacy" className="transition-colors hover:text-white">
              Privacy Policy
            </Link>
            <Link to="/terms" className="transition-colors hover:text-white">
              Terms &amp; Conditions
            </Link>
          </div>
          <button
            type="button"
            onClick={backToTop}
            className="inline-flex items-center gap-2 self-start rounded-full border border-white/15 px-3.5 py-1.5 text-[0.64rem] font-semibold uppercase tracking-[0.16em] text-white/70 transition-colors hover:border-bronze hover:bg-bronze/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze sm:self-auto"
          >
            Back to top <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </Container>
    </footer>
  )
}
