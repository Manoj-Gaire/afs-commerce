import { Link } from 'react-router-dom'
import { ArrowRight, Check, Sparkles, Star } from 'lucide-react'
import Button from './ui/Button'
import Container from './ui/Container'

const highlights = [
  'Free delivery over NPR 5,000',
  'Cash on delivery across Nepal',
  '7-day easy returns',
]

export default function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-40 top-0 h-[32rem] w-[32rem] rounded-full bg-bronze/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-32 bottom-0 h-80 w-80 rounded-full bg-bronze/[0.07] blur-3xl"
      />

      <Container className="relative pb-10 pt-10 sm:pb-14 sm:pt-14 lg:pb-20 lg:pt-20">
        <div className="grid items-center gap-12 lg:grid-cols-[1.02fr_0.98fr] lg:gap-14 xl:gap-20">
          <div className="animate-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full border border-bronze/25 bg-bronze-soft/60 px-4 py-1.5 text-[0.66rem] font-semibold uppercase tracking-[0.22em] text-bronze-dark">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              New Season Collection
            </span>

            <h1 className="mt-6 font-display text-[2.9rem] font-medium leading-[0.98] tracking-[-0.03em] text-ink sm:text-6xl xl:text-[4.9rem]">
              Quiet luxury,
              <span className="mt-1 block italic text-bronze-dark">everyday essentials.</span>
            </h1>

            <p className="mt-6 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
              Discover premium fashion and lifestyle pieces crafted for the modern wardrobe —
              minimal design, considered materials, and timeless style, delivered to your door.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button as={Link} to="/shop" size="lg" className="w-full sm:w-auto">
                Shop the Collection
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
              <Button
                as={Link}
                to="/shop?sort=newest"
                variant="secondary"
                size="lg"
                className="w-full sm:w-auto"
              >
                Explore New Arrivals
              </Button>
            </div>

            <ul className="mt-9 flex flex-wrap gap-x-6 gap-y-2.5">
              {highlights.map((item) => (
                <li key={item} className="inline-flex items-center gap-2 text-xs font-medium text-ink/70">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-bronze-soft text-bronze-dark">
                    <Check className="h-3 w-3" aria-hidden="true" />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="animate-fade-up relative mx-auto w-full max-w-[34rem] [animation-delay:120ms] lg:max-w-none">
            <div
              aria-hidden="true"
              className="absolute -right-3 -top-3 hidden h-full w-full rounded-[2rem] border border-bronze/30 sm:block"
            />

            <div className="relative overflow-hidden rounded-[2rem] border border-line bg-paper shadow-lift">
              <img
                src="https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1200&h=1400&fit=crop"
                alt="AFS Commerce seasonal fashion collection"
                className="aspect-[4/5] w-full object-cover object-center"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-ink/55 via-transparent to-ink/10"
              />

              <div className="absolute left-5 top-5 inline-flex items-center gap-2 rounded-full border border-white/25 bg-ink/55 px-3.5 py-2 text-[0.64rem] font-semibold uppercase tracking-[0.18em] text-white backdrop-blur-md">
                <Star className="h-3.5 w-3.5 fill-bronze-light text-bronze-light" aria-hidden="true" />
                Curated in Kathmandu
              </div>

              <div className="absolute inset-x-4 bottom-4 rounded-2xl border border-white/20 bg-paper/95 p-4 shadow-card backdrop-blur sm:inset-x-5 sm:bottom-5 sm:p-5">
                <div className="flex items-center gap-4">
                  <img
                    src="https://images.unsplash.com/photo-1483985988355-763728e1935b?w=240&h=300&fit=crop"
                    alt=""
                    aria-hidden="true"
                    className="h-16 w-14 shrink-0 rounded-xl object-cover sm:h-20 sm:w-16"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-[0.62rem] font-semibold uppercase tracking-[0.2em] text-bronze-dark">
                      The Seasonal Edit
                    </p>
                    <p className="mt-1 font-display text-lg leading-snug text-ink sm:text-xl">
                      Style that defines you.
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      Quality checked · Transparent pricing in NPR
                    </p>
                  </div>
                  <Link
                    to="/shop?sale=1"
                    aria-label="Shop the seasonal sale"
                    className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ink text-white transition-colors hover:bg-bronze focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze/60"
                  >
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  )
}
