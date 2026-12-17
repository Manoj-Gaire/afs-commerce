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
import { getWishlist, syncWishlist } from '../services/wishlistService'

const WishlistContext = createContext(null)
const LEGACY_STORAGE_KEY = 'afs_wishlist_v1'
const SYNC_DEBOUNCE_MS = 600

function loadLegacyWishlist() {
  try {
    const raw = window.localStorage.getItem(LEGACY_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    // Tolerate both the product-snapshot shape and legacy id arrays.
    return parsed
      .map((entry) => (typeof entry === 'string' ? { id: entry } : entry))
      .filter((item) => item && typeof item.id === 'string')
  } catch {
    return []
  }
}

export function WishlistProvider({ children }) {
  const { user } = useAuth()
  const userId = user?.id ?? null

  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(false)
  const [syncError, setSyncError] = useState('')

  const syncedForRef = useRef(null)
  const applyingServerRef = useRef(false)

  // Load the signed-in user's wishlist from the server, adopting the legacy
  // localStorage wishlist on first sign-in when the server list is empty.
  useEffect(() => {
    if (!userId) {
      syncedForRef.current = null
      applyingServerRef.current = false
      setItems([])
      setLoading(false)
      setSyncError('')
      return undefined
    }
    if (syncedForRef.current === userId) return undefined

    let active = true
    setLoading(true)
    ;(async () => {
      try {
        let serverItems = await getWishlist()
        if (!active) return
        if (serverItems.length === 0) {
          const legacy = loadLegacyWishlist()
          if (legacy.length > 0) {
            try {
              serverItems = await syncWishlist(legacy.map((item) => item.id))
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
        applyingServerRef.current = true
        setItems(loadLegacyWishlist())
        setSyncError('Your saved wishlist could not be loaded from the server. Changes may not be saved until the connection is restored.')
      } finally {
        if (active) {
          syncedForRef.current = userId
          setLoading(false)
        }
      }
    })()

    return () => {
      active = false
    }
  }, [userId])

  useEffect(() => {
    if (!userId || syncedForRef.current !== userId) return undefined
    if (applyingServerRef.current) {
      applyingServerRef.current = false
      return undefined
    }
    const timer = setTimeout(() => {
      syncWishlist(items.map((item) => item.id))
        .then((fresh) => {
          setSyncError('')
          // Adopt the server's populated products (fresh names/prices).
          // Bare-id stubs (toggled by id only) also resolve to full
          // snapshots here. Skip adoption if every local entry is already
          // a full snapshot with the same ids to avoid needless churn.
          const sameIds =
            fresh.length === items.length &&
            fresh.every((item, index) => item.id === items[index]?.id)
          const allSnapshots = items.every((item) => item.name && item.price !== undefined)
          if (sameIds && allSnapshots) return
          applyingServerRef.current = true
          setItems(fresh)
        })
        .catch((error) => {
          setSyncError(error?.message || 'Your wishlist changes could not be saved to the server.')
        })
    }, SYNC_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [items, userId])

  // Accepts a full product object (preferred, so the wishlist page can
  // render immediately) or a bare product id string.
  const toggleItem = useCallback((productOrId) => {
    const id =
      typeof productOrId === 'string' ? productOrId : productOrId?.id ?? productOrId?._id
    if (!id) return
    const productId = String(id)
    setItems((prev) => {
      if (prev.some((item) => item.id === productId)) {
        return prev.filter((item) => item.id !== productId)
      }
      if (typeof productOrId === 'object' && productOrId !== null) {
        return [...prev, { ...productOrId, id: productId }]
      }
      return [...prev, { id: productId }]
    })
  }, [])

  const isInWishlist = useCallback(
    (id) => items.some((item) => item.id === String(id)),
    [items],
  )

  const itemIds = useMemo(() => items.map((item) => item.id), [items])

  const value = useMemo(
    () => ({ items, itemIds, loading, syncError, toggleItem, isInWishlist }),
    [items, itemIds, loading, syncError, toggleItem, isInWishlist],
  )

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>
}

export function useWishlist() {
  const context = useContext(WishlistContext)
  if (!context) {
    throw new Error('useWishlist must be used within a WishlistProvider')
  }
  return context
}
