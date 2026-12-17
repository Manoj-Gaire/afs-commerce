import api from '../lib/api'
import { normalizeProduct, normalizeProducts } from '../lib/products'

export class WishlistError extends Error {
  constructor(message, { status, errors, cause } = {}) {
    super(message)
    this.name = 'WishlistError'
    this.status = status
    if (errors) this.errors = errors
    if (cause) this.cause = cause
  }
}

function toWishlistError(error) {
  const data = error?.response?.data
  const message =
    typeof data?.message === 'string' && data.message.trim()
      ? data.message
      : error?.response
        ? 'The request could not be completed. Please try again.'
        : error?.code === 'ECONNABORTED'
          ? 'The request timed out. Please try again.'
          : 'Unable to reach the server. Please check your connection and try again.'
  return new WishlistError(message, {
    status: error?.response?.status,
    errors: Array.isArray(data?.errors) ? data.errors : undefined,
    cause: error,
  })
}

/** Convert a populated server wishlist into normalized product snapshots. */
export function wishlistFromServer(wishlist) {
  return normalizeProducts(Array.isArray(wishlist?.items) ? wishlist.items : [])
}

export async function getWishlist() {
  try {
    const { data } = await api.get('/wishlist')
    return wishlistFromServer(data?.wishlist)
  } catch (error) {
    throw toWishlistError(error)
  }
}

/** Replace the server wishlist with the given product ids. Returns fresh products. */
export async function syncWishlist(productIds) {
  try {
    const { data } = await api.put('/wishlist', { productIds })
    return wishlistFromServer(data?.wishlist)
  } catch (error) {
    throw toWishlistError(error)
  }
}
