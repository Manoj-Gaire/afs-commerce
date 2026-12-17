import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useAuth } from './AuthContext'
import { useToast } from '../components/ui/Toast'
import { getCart, syncCart } from '../services/cartService'

const CartContext = createContext(null)
const LEGACY_STORAGE_KEY = 'afs_cart_v1'
const SYNC_DEBOUNCE_MS = 600

function cartItemKey(item) {
  return `${item.id}|${String(item.selectedSize ?? '')}|${String(item.selectedColor ?? '')}`
}

function loadLegacyCart() {
  try {
    const raw = window.localStorage.getItem(LEGACY_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (item) =>
        item &&
        typeof item.id === 'string' &&
        Number.isFinite(Number(item.price)) &&
        Number.isInteger(item.quantity) &&
        item.quantity > 0,
    )
  } catch {
    return []
  }
}

export function CartProvider({ children }) {
  const { user } = useAuth()
  const { toast } = useToast()
  const userId = user?.id ?? null

  const [items, setItems] = useState([])
  const [syncError, setSyncError] = useState('')
  // The user whose server cart has finished loading. While an authenticated
  // user's cart is still being fetched we must report `loading: true` even on
  // the very first render, otherwise pages like /checkout would briefly see
  // an empty cart and redirect before the server data arrives.
  const [loadedUserId, setLoadedUserId] = useState(null)
  const loading = Boolean(userId) && loadedUserId !== userId

  // The user whose server cart has been loaded and may now be synced back.
  const syncedForRef = useRef(null)
  // Set when applying server data locally so the sync effect skips once.
  const applyingServerRef = useRef(false)

  // Load the signed-in user's cart from the server. On the first sign-in the
  // pre-backend localStorage cart (if any) is adopted when the server cart
  // is still empty, so existing shoppers do not lose their items.
  useEffect(() => {
    if (!userId) {
      syncedForRef.current = null
      applyingServerRef.current = false
      setItems([])
      setLoadedUserId(null)
      setSyncError('')
      return undefined
    }
    if (syncedForRef.current === userId) return undefined

    let active = true
    ;(async () => {
      try {
        let serverItems = await getCart()
        if (!active) return
        if (serverItems.length === 0) {
          const legacy = loadLegacyCart()
          if (legacy.length > 0) {
            try {
              serverItems = await syncCart(legacy)
            } catch {
              serverItems = legacy
            }
            if (!active) return
          }
        }
        try {
          window.localStorage.removeItem(LEGACY_STORAGE_KEY)
        } catch {
          /* storage unavailable */
        }
        applyingServerRef.current = true
        setItems(serverItems)
        setSyncError('')
      } catch {
        if (!active) return
        // Server unreachable: keep an in-memory cart so shopping still works,
        // and surface the sync problem instead of failing silently.
        applyingServerRef.current = true
        setItems(loadLegacyCart())
        setSyncError('Your saved cart could not be loaded from the server. Changes may not be saved until the connection is restored.')
      } finally {
        if (active) {
          syncedForRef.current = userId
          setLoadedUserId(userId)
        }
      }
    })()

    return () => {
      active = false
    }
  }, [userId])

  // Push local changes back to the server (debounced), skipping the change
  // that merely applied server data.
  useEffect(() => {
    if (!userId || syncedForRef.current !== userId) return undefined
    if (applyingServerRef.current) {
      applyingServerRef.current = false
      return undefined
    }
    const timer = setTimeout(() => {
      syncCart(items)
        .then((fresh) => {
          setSyncError('')
          // Adopt server caps (e.g. stock limits) without looping the sync.
          applyingServerRef.current = true
          setItems(fresh)
        })
        .catch((error) => {
          setSyncError(error?.message || 'Your cart changes could not be saved to the server.')
        })
    }, SYNC_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [items, userId])

  const addItem = useCallback(
    (product, quantity = 1, selectedSize = '', selectedColor = '') => {
      if (!product || !product.id) return
      const wanted = Math.max(1, Math.trunc(Number(quantity)) || 1)
      const size = String(selectedSize ?? '')
      const color = String(selectedColor ?? '')
      setItems((prev) => {
        const existing = prev.find(
          (item) =>
            item.id === product.id &&
            String(item.selectedSize ?? '') === size &&
            String(item.selectedColor ?? '') === color,
        )
        const currentQty = existing ? existing.quantity : 0
        const stockCap =
          typeof product.stock === 'number' ? product.stock : Number.POSITIVE_INFINITY
        const nextQty = Math.min(currentQty + wanted, stockCap)
        if (nextQty <= 0) return prev
        const itemSnapshot = {
          ...product,
          id: product.id,
          _id: product._id ?? product.id,
          quantity: nextQty,
          selectedSize: size,
          selectedColor: color,
        }
        if (existing) {
          return prev.map((item) =>
            cartItemKey(item) === cartItemKey(itemSnapshot)
              ? { ...item, ...itemSnapshot }
              : item,
          )
        }
        toast({
          type: 'success',
          title: 'Added to cart',
          message: `${product.name ?? product.title ?? 'Item'} added to your cart.`,
        })
        return [...prev, itemSnapshot]
      })
    },
    [toast],
  )

  const removeItem = useCallback((id, selectedSize = '', selectedColor = '') => {
    const size = String(selectedSize ?? '')
    const color = String(selectedColor ?? '')
    setItems((prev) =>
      prev.filter(
        (item) =>
          item.id !== id ||
          String(item.selectedSize ?? '') !== size ||
          String(item.selectedColor ?? '') !== color,
      ),
    )
  }, [])

  const updateQuantity = useCallback(
    (id, quantity, selectedSize = '', selectedColor = '') => {
      const next = Math.trunc(Number(quantity))
      const size = String(selectedSize ?? '')
      const color = String(selectedColor ?? '')
      if (!Number.isFinite(next) || next < 1) {
        setItems((prev) =>
          prev.filter(
            (item) =>
              item.id !== id ||
              String(item.selectedSize ?? '') !== size ||
              String(item.selectedColor ?? '') !== color,
          ),
        )
        return
      }
      setItems((prev) =>
        prev.map((item) => {
          if (
            item.id !== id ||
            String(item.selectedSize ?? '') !== size ||
            String(item.selectedColor ?? '') !== color
          ) {
            return item
          }
          const stockCap =
            typeof item.stock === 'number' ? item.stock : Number.POSITIVE_INFINITY
          return { ...item, quantity: Math.min(next, stockCap) }
        }),
      )
    },
    [],
  )

  const clearCart = useCallback(() => {
    setItems([])
  }, [])

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [items],
  )

  const itemCount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items],
  )

  const value = useMemo(
    () => ({
      items,
      loading,
      syncError,
      addItem,
      removeItem,
      updateQuantity,
      clearCart,
      subtotal,
      total: subtotal,
      itemCount,
    }),
    [items, loading, syncError, addItem, removeItem, updateQuantity, clearCart, subtotal, itemCount],
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const context = useContext(CartContext)
  if (!context) {
    throw new Error('useCart must be used within a CartProvider')
  }
  return context
}
