import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Heart } from 'lucide-react'
import Container from '../components/ui/Container'
import SectionHeading from '../components/ui/SectionHeading'
import Button from '../components/ui/Button'
import EmptyState from '../components/ui/EmptyState'
import ProductGrid from '../components/ProductGrid'
import ProductCard from '../components/product/ProductCard'
import LoadingSpinner from '../components/ui/LoadingSpinner'
import { useWishlist } from '../context/WishlistContext'
import ErrorMessage from '../components/ui/ErrorMessage'
import { getProductById } from '../services/productService'
import { normalizeProduct } from '../lib/products'

export default function WishlistPage() {
  const { items, loading: wishlistLoading, syncError } = useWishlist()
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    const resolved = await Promise.all(
      items.map(async (item) => {
        if (item.name && item.price !== undefined) {
          const fresh = await getProductById(item.id).catch(() => null)
          return fresh ?? normalizeProduct(item)
        }
        return getProductById(item.id).catch(() => null)
      }),
    )
    setProducts(resolved.filter(Boolean))
    setLoading(false)
  }, [items])

  useEffect(() => {
    load()
  }, [load])

  if (wishlistLoading) {
    return (
      <Container className="flex justify-center py-24">
        <LoadingSpinner showLabel label="Loading wishlist…" />
      </Container>
    )
  }

  if (items.length === 0) {
    return (
      <div className="bg-canvas">
        <Container className="py-12 sm:py-16 lg:py-20">
          <SectionHeading
            eyebrow="Saved for Later"
            title="Wishlist"
            description="Tap the heart on any product to save it here."
          />
          <div className="mt-10">
            <EmptyState
              icon={Heart}
              title="Your wishlist is empty"
              description="Browse the shop and tap the heart icon on products you love to save them for later."
              action={
                <Button as={Link} to="/shop">
                  Start Shopping <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              }
            />
          </div>
        </Container>
      </div>
    )
  }

  return (
    <div className="bg-canvas">
      <Container className="py-10 sm:py-14 lg:py-16">
        <SectionHeading
          eyebrow="Saved for Later"
          title="Wishlist"
          description={`${products.length || items.length} saved ${items.length === 1 ? 'item' : 'items'}. Prices and stock are refreshed from the catalogue.`}
        />
        {syncError ? (
          <div className="mt-8">
            <ErrorMessage title="Wishlist sync problem" message={syncError} />
          </div>
        ) : null}
        <div className="mt-10">
          {loading ? (
            <div className="flex justify-center py-16">
              <LoadingSpinner showLabel label="Loading wishlist…" />
            </div>
          ) : products.length === 0 ? (
            <EmptyState
              icon={Heart}
              title="Saved items unavailable"
              description="These saved products could not be loaded right now. Please try again shortly."
              action={
                <Button variant="secondary" onClick={load}>
                  Try again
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
    </div>
  )
}
