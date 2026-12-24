import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Filter, Search, ShoppingBag, SlidersHorizontal, X } from 'lucide-react'
import { CATEGORIES, SUBCATEGORIES, normalizeCategoryKey, categoryLabel } from '../lib/products'
import { cn } from '../lib/cn'
import ProductCard from '../components/product/ProductCard'
import ProductGrid from '../components/ProductGrid'
import Container from '../components/ui/Container'
import SectionHeading from '../components/ui/SectionHeading'
import LoadingSpinner from '../components/ui/LoadingSpinner'
import ErrorMessage from '../components/ui/ErrorMessage'
import EmptyState from '../components/ui/EmptyState'
import Button from '../components/ui/Button'
import { getProducts, getProductSuggestions, getProductMeta } from '../services/productService'

const SORT_OPTIONS = [
  { key: 'newest', label: 'Newest arrivals' },
  { key: 'featured', label: 'Featured' },
  { key: 'best-sellers', label: 'Best sellers' },
  { key: 'most-popular', label: 'Most popular' },
  { key: 'price-asc', label: 'Price: low to high' },
  { key: 'price-desc', label: 'Price: high to low' },
  { key: 'rating', label: 'Highest rated' },
]

const selectClass =
  'h-11 w-full rounded-xl border border-line bg-paper px-3 text-sm text-ink transition-colors hover:border-line-strong focus:border-bronze focus:outline-none focus:ring-4 focus:ring-bronze/15'

const filterLabelClass =
  'mb-2.5 block text-[0.66rem] font-semibold uppercase tracking-[0.18em] text-ink/55'

export default function Shop() {
  const { category: routeCategory } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()

  const categoryParam = routeCategory ?? searchParams.get('category') ?? 'all'
  const activeCategory = normalizeCategoryKey(categoryParam) ?? 'all'
  const query = searchParams.get('q') ?? searchParams.get('search') ?? ''
  const sort = searchParams.get('sort') ?? 'newest'
  const saleOnly = searchParams.get('sale') === '1'
  const minPrice = searchParams.get('minPrice') ?? ''
  const maxPrice = searchParams.get('maxPrice') ?? ''
  const subcategory = searchParams.get('subcategory') ?? ''
  const brand = searchParams.get('brand') ?? ''
  const color = searchParams.get('color') ?? ''
  const size = searchParams.get('size') ?? ''
  const inStock = searchParams.get('inStock') === 'true'
  const skip = searchParams.get('skip') ?? ''

  const [products, setProducts] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filterOpen, setFilterOpen] = useState(false)
  const [searchInput, setSearchInput] = useState(query)
  const [minInput, setMinInput] = useState(minPrice)
  const [maxInput, setMaxInput] = useState(maxPrice)
  const [meta, setMeta] = useState({ categories: [], subcategories: [], brands: [], colors: [], sizes: [] })
  const [suggestions, setSuggestions] = useState([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const suggestionTimer = useRef(null)

  const updateParams = useCallback(
    (changes) => {
      const next = new URLSearchParams(searchParams)
      for (const [key, value] of Object.entries(changes)) {
        if (value === '' || value === null || value === undefined || value === false) {
          next.delete(key)
        } else {
          next.set(key, String(value))
        }
      }
      setSearchParams(next, { replace: true })
    },
    [searchParams, setSearchParams],
  )

  const loadProducts = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const result = await getProducts({
        category: activeCategory === 'all' ? undefined : activeCategory,
        q: query || undefined,
        sort,
        sale: saleOnly,
        minPrice: minPrice || undefined,
        maxPrice: maxPrice || undefined,
        subcategory: subcategory || undefined,
        brand: brand || undefined,
        color: color || undefined,
        size: size || undefined,
        inStock,
        skip: skip || undefined,
      })
      setProducts(result)
      setTotal(result.total ?? result.length)
    } catch (loadError) {
      setError(loadError?.message || 'Unable to load products right now.')
      setProducts([])
    } finally {
      setLoading(false)
    }
  }, [activeCategory, query, sort, saleOnly, minPrice, maxPrice, subcategory, brand, color, size, inStock, skip])

  useEffect(() => {
    loadProducts()
  }, [loadProducts])

  // Keep local inputs in sync when navigating via header search / nav links.
  useEffect(() => {
    setSearchInput(query)
  }, [query])
  useEffect(() => {
    setMinInput(minPrice)
    setMaxInput(maxPrice)
  }, [minPrice, maxPrice])

  // Load filter metadata (distinct subcategories, brands, colors, sizes).
  useEffect(() => {
    let cancelled = false
    getProductMeta()
      .then((data) => {
        if (!cancelled) setMeta(data)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  // Live search suggestions.
  const handleSearchInputChange = (event) => {
    const value = event.target.value
    setSearchInput(value)
    setShowSuggestions(false)
    if (suggestionTimer.current) clearTimeout(suggestionTimer.current)
    if (value.trim().length >= 2) {
      suggestionTimer.current = setTimeout(async () => {
        try {
          const found = await getProductSuggestions({ q: value.trim(), limit: 8 })
          setSuggestions(found)
          setShowSuggestions(true)
        } catch {
          setSuggestions([])
        }
      }, 250)
    } else {
      setSuggestions([])
    }
  }

  const handleSearchSubmit = (event) => {
    event.preventDefault()
    updateParams({ q: searchInput.trim() })
    setShowSuggestions(false)
  }

  const handleCategory = (key) => {
    if (routeCategory) {
      // On /category/:category the category comes from the path; switching
      // category moves to /shop so the new selection takes effect.
      const next = new URLSearchParams(searchParams)
      if (key === 'all') next.delete('category')
      else next.set('category', key)
      const suffix = next.toString()
      navigate(suffix ? `/shop?${suffix}` : '/shop', { replace: true })
      return
    }
    updateParams({ category: key === 'all' ? '' : key })
  }

  const handlePriceSubmit = (event) => {
    event.preventDefault()
    updateParams({ minPrice: minInput, maxPrice: maxInput })
  }

  const clearFilters = () => {
    setSearchInput('')
    setMinInput('')
    setMaxInput('')
    setShowSuggestions(false)
    if (routeCategory) navigate('/shop', { replace: true })
    else setSearchParams({}, { replace: true })
  }

  const hasActiveFilters =
    activeCategory !== 'all' ||
    query ||
    saleOnly ||
    minPrice ||
    maxPrice ||
    sort !== 'newest' ||
    subcategory ||
    brand ||
    color ||
    size ||
    inStock ||
    skip

  const categoryFilters = [{ key: 'all', label: 'All Products' }, ...CATEGORIES]

  // Subcategory options: known subcategories for the active category,
  // otherwise every distinct subcategory in the data.
  const subcategoryOptions = subcategory
    ? [subcategory]
    : activeCategory !== 'all' && SUBCATEGORIES[activeCategory]
      ? SUBCATEGORIES[activeCategory]
      : meta.subcategories

  const filterPanel = (
    <div className="space-y-7">
      <div>
        <h2 className={filterLabelClass}>Shop by Category</h2>
        <div className="space-y-1">
          {categoryFilters.map((filter) => (
            <button
              key={filter.key}
              type="button"
              onClick={() => handleCategory(filter.key)}
              aria-pressed={activeCategory === filter.key}
              className={cn(
                'flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze/50',
                activeCategory === filter.key
                  ? 'bg-ink text-cream shadow-[0_8px_18px_-12px_rgba(22,19,15,0.8)]'
                  : 'text-ink/65 hover:bg-ink/[0.045] hover:text-ink',
              )}
            >
              <span>{filter.label}</span>
              {activeCategory === filter.key ? (
                <span className="h-1.5 w-1.5 rounded-full bg-bronze-light" aria-hidden="true" />
              ) : null}
            </button>
          ))}
        </div>
      </div>

      <div className="border-t border-line pt-6">
        <label htmlFor="shop-subcategory" className={filterLabelClass}>
          Subcategory
        </label>
        <select
          id="shop-subcategory"
          value={subcategory}
          onChange={(event) => updateParams({ subcategory: event.target.value })}
          className={cn(selectClass, 'px-3')}
        >
          <option value="">All subcategories</option>
          {subcategoryOptions.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="shop-brand" className={filterLabelClass}>
          Brand
        </label>
        <select
          id="shop-brand"
          value={brand}
          onChange={(event) => updateParams({ brand: event.target.value })}
          className={cn(selectClass, 'px-3')}
        >
          <option value="">All brands</option>
          {meta.brands.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="shop-color" className={filterLabelClass}>
            Color
          </label>
          <select
            id="shop-color"
            value={color}
            onChange={(event) => updateParams({ color: event.target.value })}
            className={cn(selectClass, 'px-3')}
          >
            <option value="">Any color</option>
            {meta.colors.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="shop-size" className={filterLabelClass}>
            Size
          </label>
          <select
            id="shop-size"
            value={size}
            onChange={(event) => updateParams({ size: event.target.value })}
            className={cn(selectClass, 'px-3')}
          >
            <option value="">Any size</option>
            {meta.sizes.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>
      </div>

      <form onSubmit={handlePriceSubmit} className="border-t border-line pt-6">
        <h2 className={filterLabelClass}>Price (NPR)</h2>
        <div className="flex items-center gap-2">
          <label className="sr-only" htmlFor="shop-min-price">Minimum price</label>
          <input
            id="shop-min-price"
            type="number"
            min="0"
            value={minInput}
            onChange={(event) => setMinInput(event.target.value)}
            placeholder="Min"
            className={cn(selectClass, 'px-3')}
          />
          <span className="text-muted" aria-hidden="true">–</span>
          <label className="sr-only" htmlFor="shop-max-price">Maximum price</label>
          <input
            id="shop-max-price"
            type="number"
            min="0"
            value={maxInput}
            onChange={(event) => setMaxInput(event.target.value)}
            placeholder="Max"
            className={cn(selectClass, 'px-3')}
          />
        </div>
        <Button type="submit" variant="secondary" size="sm" fullWidth className="mt-3">
          Apply price filter
        </Button>
      </form>

      <div className="space-y-2.5 border-t border-line pt-6">
        <label
          className={cn(
            'flex cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-3 text-sm font-medium transition-colors',
            inStock
              ? 'border-bronze/60 bg-bronze-soft/70 text-ink'
              : 'border-line bg-paper text-ink/70 hover:border-line-strong',
          )}
        >
          <input
            type="checkbox"
            checked={inStock}
            onChange={(event) => updateParams({ inStock: event.target.checked ? 'true' : '' })}
            className="h-4 w-4 rounded accent-bronze"
          />
          In stock only
        </label>

        <label
          className={cn(
            'flex cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-3 text-sm font-medium transition-colors',
            saleOnly
              ? 'border-bronze/60 bg-bronze-soft/70 text-ink'
              : 'border-line bg-paper text-ink/70 hover:border-line-strong',
          )}
        >
          <input
            type="checkbox"
            checked={saleOnly}
            onChange={(event) => updateParams({ sale: event.target.checked ? '1' : '' })}
            className="h-4 w-4 rounded accent-bronze"
          />
          On sale only
        </label>
      </div>

      {hasActiveFilters ? (
        <button
          type="button"
          onClick={clearFilters}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-bronze-dark underline-offset-4 hover:underline"
        >
          <X className="h-4 w-4" aria-hidden="true" /> Clear all filters
        </button>
      ) : null}
    </div>
  )

  return (
    <div className="bg-canvas">
      <section className="relative overflow-hidden border-b border-line bg-cream/60">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-bronze/10 blur-3xl"
        />
        <Container className="relative py-10 sm:py-14">
          <SectionHeading
            eyebrow={saleOnly && activeCategory === 'all' ? 'Seasonal Sale' : 'Shop'}
            title={
              saleOnly && activeCategory === 'all'
                ? 'Sale'
                : activeCategory === 'all'
                  ? 'All Products'
                  : categoryLabel(activeCategory)
            }
            description={
              query
                ? `Results for “${query}”`
                : 'Browse the full AFS Commerce collection.'
            }
          />

          <form onSubmit={handleSearchSubmit} role="search" className="relative mt-7 max-w-2xl">
            <label htmlFor="shop-search" className="sr-only">
              Search products
            </label>
            <Search
              className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              id="shop-search"
              type="search"
              value={searchInput}
              onChange={handleSearchInputChange}
              onFocus={() => setShowSuggestions(true)}
              placeholder="Search products by name, brand or keyword…"
              className="h-12 w-full rounded-full border border-line bg-paper pl-11 pr-28 text-sm text-ink shadow-[inset_0_1px_2px_rgba(22,19,15,0.03)] placeholder:text-muted/70 transition-all focus:border-bronze focus:outline-none focus:ring-4 focus:ring-bronze/15"
            />
            <button
              type="submit"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-full bg-ink px-4 py-2 text-[0.66rem] font-semibold uppercase tracking-[0.14em] text-white transition-colors hover:bg-ink-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze/60"
            >
              Search
            </button>
            {showSuggestions && suggestions.length > 0 ? (
              <ul
                className="animate-scale-in absolute z-20 mt-2 w-full overflow-hidden rounded-2xl border border-line bg-paper p-1.5 shadow-card"
                role="listbox"
              >
                {suggestions.map((suggestion) => (
                  <li key={suggestion}>
                    <button
                      type="button"
                      onClick={() => {
                        updateParams({ q: suggestion })
                        setSearchInput(suggestion)
                        setShowSuggestions(false)
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-sm text-ink transition-colors hover:bg-canvas"
                    >
                      <Search className="h-3.5 w-3.5 shrink-0 text-bronze-dark" aria-hidden="true" />
                      {suggestion}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </form>
        </Container>
      </section>

      <Container className="py-10 sm:py-14">
        <div className="flex flex-col gap-8 lg:flex-row">
          <aside className="hidden w-64 shrink-0 lg:block" aria-label="Product filters">
            <div className="sticky top-32 rounded-3xl border border-line bg-paper p-5 shadow-soft">
              <div className="mb-5 flex items-center gap-2 border-b border-line pb-4">
                <SlidersHorizontal className="h-4 w-4 text-bronze-dark" aria-hidden="true" />
                <h2 className="font-display text-lg text-ink">Filters</h2>
              </div>
              {filterPanel}
            </div>
          </aside>

          <div className="min-w-0 flex-1">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted" aria-live="polite">
                {loading
                  ? 'Loading products…'
                  : `${total} ${total === 1 ? 'product' : 'products'} found`}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setFilterOpen((open) => !open)}
                  aria-expanded={filterOpen}
                  aria-controls="shop-mobile-filters"
                  className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-paper px-4 text-xs font-semibold uppercase tracking-[0.12em] text-ink/75 transition-colors hover:border-ink/40 hover:text-ink lg:hidden"
                >
                  <Filter className="h-4 w-4" aria-hidden="true" />
                  Filters
                </button>
                <label htmlFor="shop-sort" className="sr-only">
                  Sort products
                </label>
                <select
                  id="shop-sort"
                  value={sort}
                  onChange={(event) => updateParams({ sort: event.target.value })}
                  className="h-10 rounded-full border border-line bg-paper px-4 text-sm text-ink transition-colors hover:border-line-strong focus:border-bronze focus:outline-none focus:ring-4 focus:ring-bronze/15"
                >
                  {SORT_OPTIONS.map((option) => (
                    <option key={option.key} value={option.key}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {filterOpen ? (
              <div
                id="shop-mobile-filters"
                className="animate-fade-in mb-6 rounded-3xl border border-line bg-paper p-5 shadow-soft lg:hidden"
              >
                {filterPanel}
              </div>
            ) : null}

            {loading ? (
              <div className="flex justify-center py-20">
                <LoadingSpinner showLabel label="Loading products…" />
              </div>
            ) : error ? (
              <ErrorMessage title="Products unavailable" message={error} onRetry={loadProducts} />
            ) : products.length === 0 ? (
              <EmptyState
                icon={ShoppingBag}
                title="No products found"
                description="Try adjusting your search, price range, or browse another category."
                action={
                  <Button variant="secondary" onClick={clearFilters}>
                    Clear filters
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
            {total > products.length && !loading ? (
              <div className="mt-12 flex justify-center">
                <Button
                  variant="secondary"
                  onClick={() => updateParams({ skip: String(products.length) })}
                >
                  Load more products
                </Button>
              </div>
            ) : null}
          </div>
        </div>
      </Container>
    </div>
  )
}
