import { Link } from 'react-router-dom'
import { ArrowRight, Sparkles } from 'lucide-react'
import Button from './ui/Button'

export default function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div className="absolute inset-0 z-0">
        <img
          src="https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1600&h=700&fit=crop"
          alt="Fashion editorial"
          loading="lazy"
          className="h-[600px] w-full object-cover object-center opacity-70"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-ink/80 via-ink/40 to-transparent" />
      </div>

      <div className="relative z-10 flex flex-col items-center justify-center text-center px-6 py-24 md:py-32">
        <span className="inline-flex items-center gap-2 rounded-full bg-bronze/20 px-4 py-1.5 text-[0.75rem] font-semibold text-bronze-soft mb-6 uppercase tracking-wider">
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          New Season Collection
        </span>
        <h1 className="font-display text-5xl font-bold tracking-tight text-white mb-6 md:text-6xl lg:text-7xl leading-tight">
          Style That Defines <br />
          <span className="italic text-bronze-soft">You</span>
        </h1>
        <p className="text-lg text-white/80 max-w-2xl mb-10 md:text-xl lg:mb-12 leading-relaxed">
          Discover premium fashion essentials crafted for the modern wardrobe. Minimal design, quality materials, and timeless style.
        </p>
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Button as={Link} to="/shop" size="lg" className="w-full sm:w-auto">
            Shop Now <ArrowRight className="h-4 w-4 ml-2" aria-hidden="true" />
          </Button>
          <Button as={Link} to="/shop" variant="secondary" size="lg" className="w-full sm:w-auto">
            Explore Collection
          </Button>
        </div>
      </div>
    </section>
  )
}