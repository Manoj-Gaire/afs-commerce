import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Filter, Search, ShoppingBag, X } from 'lucide-react'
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
  'h-11 w-full rounded-xl border border-line bg-paper px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-bronze/30'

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
    <div className="space-y-8">
      <div>
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-ink/70">
          Shop by Category
        </h2>
        <div className="space-y-2">
          {categoryFilters.map((filter) => (
            <button
              key={filter.key}
              type="button"
              onClick={() => handleCategory(filter.key)}
              aria-pressed={activeCategory === filter.key}
              className={cn(
                'flex w-full items-center justify-between rounded-xl px-4 py-2.5 text-sm transition-colors',
                activeCategory === filter.key
                  ? 'bg-bronze text-white'
                  : 'bg-paper text-ink/70 hover:bg-ink/5 hover:text-ink',
              )}
            >
              <span>{filter.label}</span>
              {activeCategory === filter.key ? (
                <span className="h-2 w-2 rounded-full bg-white" aria-hidden="true" />
              ) : null}
            </button>
          ))}
        </div>
      </div>

      <div>
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-ink/70">
          Subcategory
        </h2>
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
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-ink/70">
          Brand
        </h2>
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

      <div>
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-ink/70">
          Color
        </h2>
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
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-ink/70">
          Size
        </h2>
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

      <label
        className={cn(
          'flex cursor-pointer items-center gap-2.5 rounded-xl border px-4 py-3 text-sm',
          inStock ? 'border-bronze bg-bronze-soft text-ink' : 'border-line bg-paper text-ink/70',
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

      <form onSubmit={handlePriceSubmit}>
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-ink/70">
          Price (NPR)
        </h2>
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

      <label
        className={cn(
          'flex cursor-pointer items-center gap-2.5 rounded-xl border px-4 py-3 text-sm',
          saleOnly ? 'border-bronze bg-bronze-soft text-ink' : 'border-line bg-paper text-ink/70',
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

      {hasActiveFilters ? (
        <button
          type="button"
          onClick={clearFilters}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-bronze hover:underline"
        >
          <X className="h-4 w-4" aria-hidden="true" /> Clear all filters
        </button>
      ) : null}
    </div>
  )

  return (
    <Container className="py-12 sm:py-16">
      <SectionHeading
        eyebrow="Shop"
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

      <form onSubmit={handleSearchSubmit} role="search" className="relative mt-8 max-w-xl">
        <label htmlFor="shop-search" className="sr-only">
          Search products
        </label>
        <Search
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
          aria-hidden="true"
        />
        <input
          id="shop-search"
          type="search"
          value={searchInput}
          onChange={handleSearchInputChange}
          onFocus={() => setShowSuggestions(true)}
          placeholder="Search products by name, brand or keyword…"
          className="h-11 w-full rounded-full border border-line bg-paper pl-10 pr-24 text-sm text-ink placeholder:text-muted/80 focus:outline-none focus:ring-2 focus:ring-bronze/25"
        />
        <button
          type="submit"
          className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-full bg-ink px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-white transition-colors hover:bg-ink-soft"
        >
          Search
        </button>
        {showSuggestions && suggestions.length > 0 ? (
          <ul
            className="absolute z-20 mt-2 w-full rounded-xl border border-line bg-paper shadow-lg"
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
                  className="block w-full px-4 py-2 text-left text-sm text-ink hover:bg-ink/5"
                >
                  {suggestion}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </form>

      <div className="mt-10 flex flex-col gap-6 lg:flex-row">
        <aside className="hidden w-64 shrink-0 lg:block" aria-label="Product filters">
          {filterPanel}
        </aside>

        <main className="min-w-0 flex-1">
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
                className="inline-flex items-center gap-2 rounded-xl border border-line bg-paper px-3 py-2 text-sm text-ink/70 transition-colors hover:bg-ink/5 lg:hidden"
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
                className="h-10 rounded-xl border border-line bg-paper px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-bronze/30"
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
            <div className="mb-6 rounded-xl border border-line bg-paper p-4 lg:hidden">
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
            <div className="mt-10 flex justify-center">
              <Button variant="secondary" onClick={() => updateParams({ skip: String(products.length) })}>
                Load more products
              </Button>
            </div>
          ) : null}
        </main>
      </div>
    </Container>
  )
}
