import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Headphones,
  Leaf,
  Loader2,
  ShieldCheck,
  Sparkles,
  Truck,
} from 'lucide-react'
import Container from '../components/ui/Container'
import SectionHeading from '../components/ui/SectionHeading'
import Button from '../components/ui/Button'
import LoadingSpinner from '../components/ui/LoadingSpinner'
import ErrorMessage from '../components/ui/ErrorMessage'
import EmptyState from '../components/ui/EmptyState'
import Hero from '../components/Hero'
import { CATEGORIES } from '../lib/products'
import { emailPattern } from '../lib/formStyles'
import CategoryCard from '../components/CategoryCard'
import ProductCard from '../components/product/ProductCard'
import ProductGrid from '../components/ProductGrid'
import { getProducts } from '../services/productService'
import { subscribeNewsletter } from '../services/siteService'

const FEATURES = [
  {
    icon: Truck,
    title: 'Free Shipping',
    description: 'Complimentary delivery on orders over NPR 5,000, anywhere in Nepal.',
  },
  {
    icon: ShieldCheck,
    title: 'Secure Shopping',
    description: 'Cash on delivery with verified stock and transparent pricing in NPR.',
  },
  {
    icon: Headphones,
    title: 'Customer Support',
    description: 'Our Kathmandu-based support team is ready to help before and after you order.',
  },
  {
    icon: Leaf,
    title: 'Thoughtfully Made',
    description: 'Considered materials and honest craftsmanship, made to last beyond the season.',
  },
]

function ProductSection({
  eyebrow,
  title,
  description,
  products,
  loading,
  error,
  onRetry,
  tone = 'canvas',
}) {
  return (
    <section className={tone === 'cream' ? 'bg-cream/60 py-14 sm:py-20' : 'py-14 sm:py-20'}>
      <Container>
        <div className="flex flex-wrap items-end justify-between gap-5">
          <SectionHeading eyebrow={eyebrow} title={title} description={description} />
          <Link
            to="/shop"
            className="group inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-paper px-4 py-2 text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-ink transition-colors hover:border-bronze hover:bg-bronze-soft/50 hover:text-bronze-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze/60"
          >
            View all
            <ArrowRight
              className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
        </div>

        <div className="mt-10">
          {loading ? (
            <div className="flex justify-center py-16">
              <LoadingSpinner showLabel label="Loading products…" />
            </div>
          ) : error ? (
            <ErrorMessage title="Products unavailable" message={error} onRetry={onRetry} />
          ) : products.length === 0 ? (
            <EmptyState
              title="No products yet"
              description="The catalogue is being prepared. Please check back shortly, or browse the categories above."
              action={
                <Button as={Link} to="/shop" variant="secondary">
                  Browse the shop
                </Button>
              }
            />
          ) : (
            <ProductGrid>
              {products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </ProductGrid>
          )}
        </div>
      </Container>
    </section>
  )
}

export default function Home() {
  const [featured, setFeatured] = useState([])
  const [newArrivals, setNewArrivals] = useState([])
  const [bestSellers, setBestSellers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [newsletterEmail, setNewsletterEmail] = useState('')
  const [newsletterError, setNewsletterError] = useState('')
  const [subscribed, setSubscribed] = useState(false)
  const [subscribing, setSubscribing] = useState(false)

  const loadProducts = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [featuredResult, newestResult, bestResult] = await Promise.all([
        getProducts({ sort: 'featured', limit: 8 }),
        getProducts({ sort: 'newest', limit: 4 }),
        getProducts({ sort: 'best-sellers', limit: 4 }),
      ])
      setFeatured(featuredResult)
      setNewArrivals(newestResult)
      setBestSellers(bestResult)
    } catch (loadError) {
      setError(loadError?.message || 'Unable to load products right now.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadProducts()
  }, [loadProducts])

  const handleSubscribe = async (event) => {
    event.preventDefault()
    const email = newsletterEmail.trim()
    if (!emailPattern.test(email)) {
      setNewsletterError('Please enter a valid email address.')
      setSubscribed(false)
      return
    }
    setNewsletterError('')
    setSubscribing(true)
    try {
      await subscribeNewsletter(email)
      setSubscribed(true)
      setNewsletterEmail('')
    } catch (subscribeError) {
      setNewsletterError(
        subscribeError?.message || 'Unable to subscribe right now. Please try again.',
      )
    } finally {
      setSubscribing(false)
    }
  }

  return (
    <div className="bg-canvas">
      <Hero />

      {/* Value strip */}
      <section className="border-y border-line bg-paper/70">
        <Container>
          <ul className="grid divide-y divide-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            {[
              { icon: Truck, label: 'Free delivery over NPR 5,000' },
              { icon: ShieldCheck, label: 'Cash on delivery across Nepal' },
              { icon: Leaf, label: '7-day easy returns' },
            ].map((item) => (
              <li
                key={item.label}
                className="flex items-center justify-center gap-2.5 px-4 py-4 text-center text-[0.72rem] font-semibold uppercase tracking-[0.16em] text-ink/70"
              >
                <item.icon className="h-4 w-4 shrink-0 text-bronze-dark" aria-hidden="true" />
                {item.label}
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <section className="py-14 sm:py-20">
        <Container>
          <div className="flex flex-wrap items-end justify-between gap-5">
            <SectionHeading
              eyebrow="Shop by Category"
              title="Curated Collections"
              description="Explore our thoughtfully organized categories to find your next favorite piece."
            />
            <Link
              to="/shop"
              className="group inline-flex items-center gap-1.5 text-sm font-semibold text-bronze-dark underline-offset-4 hover:underline"
            >
              Browse everything
              <ArrowUpRight
                className="h-4 w-4 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </div>
          <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {CATEGORIES.map((category) => (
              <CategoryCard key={category.key} category={category} />
            ))}
          </div>
        </Container>
      </section>

      <ProductSection
        tone="cream"
        eyebrow="Featured Products"
        title="Customer Favorites"
        description="Our most loved pieces, handpicked for you."
        products={featured}
        loading={loading}
        error={error}
        onRetry={loadProducts}
      />

      <ProductSection
        eyebrow="New Arrivals"
        title="Just Dropped"
        description="Fresh styles for the new season, straight from the latest catalogue update."
        products={newArrivals}
        loading={loading}
        error={error}
        onRetry={loadProducts}
      />

      {/* Seasonal sale banner */}
      <section className="pb-4 pt-2 sm:pb-6">
        <Container>
          <div className="relative overflow-hidden rounded-[2rem] border border-bronze/25 bg-ink shadow-lift">
            <div className="absolute inset-0">
              <img
                src="https://images.unsplash.com/photo-1483985988355-763728e1935b?w=1600&h=700&fit=crop"
                alt="Seasonal collection"
                loading="lazy"
                className="h-full w-full object-cover object-center opacity-50"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/85 to-ink/30" />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-20 -top-20 h-80 w-80 rounded-full bg-bronze/25 blur-3xl"
              />
            </div>
            <div className="relative z-10 flex flex-col items-start justify-between gap-8 px-6 py-14 sm:px-12 sm:py-20 lg:flex-row lg:items-end">
              <div className="max-w-2xl">
                <span className="inline-flex items-center gap-2 rounded-full border border-bronze-light/30 bg-bronze/20 px-3.5 py-1.5 text-[0.64rem] font-semibold uppercase tracking-[0.2em] text-bronze-light">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Seasonal Sale
                </span>
                <h2 className="mt-5 font-display text-4xl font-medium leading-[1.05] tracking-[-0.02em] text-white sm:text-5xl lg:text-6xl">
                  Style for <span className="italic text-bronze-light">every moment.</span>
                </h2>
                <p className="mt-5 max-w-xl text-base leading-relaxed text-white/70">
                  Discover our latest seasonal collection with premium fabrics, timeless cuts,
                  and effortless elegance — now at sale prices.
                </p>
              </div>
              <Button as={Link} to="/shop?sale=1" variant="light" size="lg" className="shrink-0">
                Shop the Sale <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </Container>
      </section>

      <ProductSection
        tone="cream"
        eyebrow="Best Sellers"
        title="Most Wanted"
        description="Ranked by real orders placed in our store."
        products={bestSellers}
        loading={loading}
        error={error}
        onRetry={loadProducts}
      />

      <section className="py-14 sm:py-20">
        <Container>
          <SectionHeading
            align="center"
            eyebrow="Our Commitment"
            title="Why Choose AFS-Commerce"
            description="Built on quality, trust, and service."
          />
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((feature) => (
              <div
                key={feature.title}
                className="group relative overflow-hidden rounded-3xl border border-line bg-paper p-6 text-center shadow-soft transition-all duration-300 hover:-translate-y-1 hover:border-bronze/35 hover:shadow-card sm:p-7"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-bronze/10 blur-2xl transition-opacity group-hover:opacity-100"
                />
                <div className="relative mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-bronze/20 bg-bronze-soft/70 text-bronze-dark">
                  <feature.icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="relative font-display text-xl text-ink">{feature.title}</h3>
                <p className="relative mt-2 text-sm leading-relaxed text-muted">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <section className="pb-16 sm:pb-24">
        <Container>
          <div className="relative overflow-hidden rounded-[2rem] border border-line bg-ink px-6 py-10 text-white shadow-lift sm:px-12 sm:py-14 md:flex md:items-center md:justify-between md:gap-10">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -left-24 top-0 h-72 w-72 rounded-full bg-bronze/20 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 right-0 h-72 w-72 rounded-full bg-bronze/10 blur-3xl"
            />
            <div className="relative md:w-1/2">
              <span className="eyebrow text-bronze-light">Join Our Community</span>
              <h3 className="mt-4 font-display text-3xl leading-tight tracking-[-0.02em] text-white sm:text-4xl">
                Stay in the know
              </h3>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-white/60">
                Subscribe to our newsletter for early access to new collections, exclusive
                offers, and style inspiration.
              </p>
            </div>
            <div className="relative mt-8 md:mt-0 md:w-1/2">
              {subscribed ? (
                <p
                  className="flex items-start gap-3 rounded-2xl border border-emerald-400/25 bg-emerald-400/10 p-4 text-sm font-medium text-emerald-100"
                  role="status"
                >
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" aria-hidden="true" />
                  Thank you — you are subscribed. Welcome to the AFS community.
                </p>
              ) : (
                <form className="flex flex-col gap-3 sm:flex-row" onSubmit={handleSubscribe} noValidate>
                  <div className="flex-1">
                    <label htmlFor="newsletter-email" className="sr-only">
                      Email address for newsletter
                    </label>
                    <input
                      id="newsletter-email"
                      type="email"
                      value={newsletterEmail}
                      onChange={(event) => {
                        setNewsletterEmail(event.target.value)
                        if (newsletterError) setNewsletterError('')
                      }}
                      placeholder="Enter your email"
                      aria-invalid={Boolean(newsletterError)}
                      aria-describedby={newsletterError ? 'newsletter-error' : undefined}
                      className="h-12 w-full rounded-full border border-white/15 bg-white/[0.06] px-5 text-sm text-white placeholder:text-white/40 transition-all focus:border-bronze-light focus:bg-white/[0.1] focus:outline-none focus:ring-4 focus:ring-bronze/20"
                    />
                    {newsletterError ? (
                      <p id="newsletter-error" className="mt-1.5 pl-2 text-xs text-red-300">
                        {newsletterError}
                      </p>
                    ) : null}
                  </div>
                  <Button
                    type="submit"
                    variant="light"
                    size="md"
                    className="h-12 shrink-0"
                    disabled={subscribing}
                    aria-busy={subscribing}
                  >
                    {subscribing ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        Subscribing…
                      </>
                    ) : (
                      <>
                        Subscribe <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </>
                    )}
                  </Button>
                </form>
              )}
            </div>
          </div>
        </Container>
      </section>
    </div>
  )
}
