import api from '../lib/api'
import { normalizeProduct } from '../lib/products'

export class CartError extends Error {
  constructor(message, { status, errors, cause } = {}) {
    super(message)
    this.name = 'CartError'
    this.status = status
    if (errors) this.errors = errors
    if (cause) this.cause = cause
  }
}

function toCartError(error) {
  const data = error?.response?.data
  const message =
    typeof data?.message === 'string' && data.message.trim()
      ? data.message
      : error?.response
        ? 'The request could not be completed. Please try again.'
        : error?.code === 'ECONNABORTED'
          ? 'The request timed out. Please try again.'
          : 'Unable to reach the server. Please check your connection and try again.'
  return new CartError(message, {
    status: error?.response?.status,
    errors: Array.isArray(data?.errors) ? data.errors : undefined,
    cause: error,
  })
}

/** Convert a populated server cart into storefront items (product snapshot + quantity). */
export function cartFromServer(cart) {
  const rawItems = Array.isArray(cart?.items) ? cart.items : []
  return rawItems
    .map((item) => {
      const product = normalizeProduct(item?.product)
      if (!product) return null
      const quantity = Math.trunc(Number(item?.quantity))
      if (!Number.isFinite(quantity) || quantity < 1) return null
      return {
        ...product,
        quantity: Math.min(quantity, product.stock || quantity),
        selectedSize: item.selectedSize ?? '',
        selectedColor: item.selectedColor ?? '',
      }
    })
    .filter(Boolean)
}

export async function getCart() {
  try {
    const { data } = await api.get('/cart')
    return cartFromServer(data?.cart)
  } catch (error) {
    throw toCartError(error)
  }
}

/** Replace the server cart with the given snapshots. Returns fresh server items. */
export async function syncCart(items) {
  try {
    const { data } = await api.put('/cart', {
      items: (items ?? []).map((item) => ({
        productId: item.id,
        quantity: item.quantity,
        selectedSize: item.selectedSize ?? '',
        selectedColor: item.selectedColor ?? '',
      })),
    })
    return cartFromServer(data?.cart)
  } catch (error) {
    throw toCartError(error)
  }
}
