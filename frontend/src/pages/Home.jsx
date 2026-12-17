import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  CheckCircle2,
  Headphones,
  Leaf,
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

function ProductSection({ eyebrow, title, description, products, loading, error, onRetry }) {
  return (
    <section className="py-12 sm:py-16">
      <Container>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionHeading eyebrow={eyebrow} title={title} description={description} />
          <Link
            to="/shop"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-bronze hover:underline"
          >
            View all <ArrowRight className="h-4 w-4" aria-hidden="true" />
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

      <section className="py-12 sm:py-16">
        <Container>
          <SectionHeading
            eyebrow="Shop by Category"
            title="Curated Collections"
            description="Explore our thoughtfully organized categories to find your next favorite piece."
          />
          <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {CATEGORIES.map((category) => (
              <CategoryCard key={category.key} category={category} />
            ))}
          </div>
        </Container>
      </section>

      <div className="bg-paper/50">
        <ProductSection
          eyebrow="Featured Products"
          title="Customer Favorites"
          description="Our most loved pieces, handpicked for you."
          products={featured}
          loading={loading}
          error={error}
          onRetry={loadProducts}
        />
      </div>

      <ProductSection
        eyebrow="New Arrivals"
        title="Just Dropped"
        description="Fresh styles for the new season, straight from the latest catalogue update."
        products={newArrivals}
        loading={loading}
        error={error}
        onRetry={loadProducts}
      />

      <section className="py-6 sm:py-8">
        <Container>
          <div className="relative overflow-hidden rounded-xl border border-line bg-ink">
            <div className="absolute inset-0">
              <img
                src="https://images.unsplash.com/photo-1483985988355-763728e1935b?w=1600&h=700&fit=crop"
                alt="Seasonal collection"
                loading="lazy"
                className="h-full w-full object-cover object-center opacity-60"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-ink/90 via-ink/60 to-transparent" />
            </div>
            <div className="relative z-10 flex flex-col items-start justify-center px-6 py-16 sm:px-12 sm:py-20 lg:flex-row lg:items-end lg:justify-between">
              <div className="mb-10 max-w-lg lg:mb-0 lg:mr-12">
                <span className="mb-4 inline-flex items-center gap-2 rounded-full bg-bronze/20 px-3 py-1 text-[0.75rem] font-semibold uppercase tracking-wider text-bronze-soft">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  Seasonal Sale
                </span>
                <h2 className="mb-6 font-display text-4xl leading-tight font-bold tracking-tight text-white lg:text-5xl">
                  Style for Every Moment
                </h2>
                <p className="mb-8 max-w-lg text-lg text-white/80 lg:mb-0">
                  Discover our latest seasonal collection with premium fabrics, timeless cuts,
                  and effortless elegance — now at sale prices.
                </p>
              </div>
              <Button as={Link} to="/shop?sale=1" size="lg">
                Shop the Sale <ArrowRight className="h-4 w-4 ml-2" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </Container>
      </section>

      <div className="bg-paper/50">
        <ProductSection
          eyebrow="Best Sellers"
          title="Most Wanted"
          description="Ranked by real orders placed in our store."
          products={bestSellers}
          loading={loading}
          error={error}
          onRetry={loadProducts}
        />
      </div>

      <section className="py-12 sm:py-16">
        <Container>
          <SectionHeading
            eyebrow="Our Commitment"
            title="Why Choose AFS-Commerce"
            description="Built on quality, trust, and service."
          />
          <div className="mt-12 grid gap-8 md:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((feature) => (
              <div key={feature.title} className="flex flex-col items-center text-center">
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-bronze/10 text-bronze">
                  <feature.icon className="h-6 w-6" aria-hidden="true" />
                </div>
                <h3 className="mb-2 font-display text-lg text-ink">{feature.title}</h3>
                <p className="max-w-xs text-sm leading-relaxed text-muted">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <section className="pb-16 sm:pb-20">
        <Container>
          <div className="rounded-xl border border-line bg-paper p-8 sm:p-12 md:flex md:items-center md:justify-between gap-8">
            <div className="md:w-1/2">
              <span className="mb-3 block text-xs font-semibold uppercase tracking-[0.22em] text-bronze">
                Join Our Community
              </span>
              <h3 className="mb-4 font-display text-3xl tracking-tight text-ink sm:text-4xl">
                Stay in the know
              </h3>
              <p className="max-w-md text-sm leading-relaxed text-muted">
                Subscribe to our newsletter for early access to new collections, exclusive
                offers, and style inspiration.
              </p>
            </div>
            <div className="mt-8 md:mt-0 md:w-1/2">
              {subscribed ? (
                <p className="flex items-center gap-2 text-sm font-medium text-emerald-700" role="status">
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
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
                      className="h-12 w-full rounded-xl border border-line bg-transparent px-4 text-sm text-ink placeholder:text-muted/60 focus:outline-none focus:ring-2 focus:ring-bronze"
                    />
                    {newsletterError ? (
                      <p id="newsletter-error" className="mt-1.5 text-xs text-red-600">
                        {newsletterError}
                      </p>
                    ) : null}
                  </div>
                  <Button type="submit" size="md" className="h-12 shrink-0" disabled={subscribing} aria-busy={subscribing}>
                    {subscribing ? 'Subscribing…' : 'Subscribe'} <ArrowRight className="h-4 w-4 ml-2" aria-hidden="true" />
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
