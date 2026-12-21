import api from '../lib/api'

export class OrderError extends Error {
  constructor(message, { status, errors, cause } = {}) {
    super(message)
    this.name = 'OrderError'
    this.status = status
    if (errors) this.errors = errors
    if (cause) this.cause = cause
  }
}

function toOrderError(error) {
  const data = error?.response?.data
  const message =
    typeof data?.message === 'string' && data.message.trim()
      ? data.message
      : error?.response
        ? 'The request could not be completed. Please try again.'
        : error?.code === 'ECONNABORTED'
          ? 'The request timed out. Please try again.'
          : 'Unable to reach the server. Please check your connection and try again.'
  return new OrderError(message, {
    status: error?.response?.status,
    errors: Array.isArray(data?.errors) ? data.errors : undefined,
    cause: error,
  })
}

/**
 * items: [{ productId, quantity, selectedSize, selectedColor }]
 * shippingAddress: { name, email, phone, altPhone, province, district, city,
 *                    address, landmark, country, instructions }
 * requestId: client-generated idempotency key
 */
export async function createOrder(payload) {
  try {
    const { data } = await api.post('/orders', payload)
    return data?.order ?? null
  } catch (error) {
    throw toOrderError(error)
  }
}

export async function validateCheckout(payload) {
  try {
    const { data } = await api.post('/checkout/validate', payload)
    return data
  } catch (error) {
    throw toOrderError(error)
  }
}

export async function getMyOrders() {
  try {
    const { data } = await api.get('/orders/my-orders')
    return Array.isArray(data?.orders) ? data.orders : []
  } catch (error) {
    throw toOrderError(error)
  }
}

export async function getOrderById(id) {
  try {
    const { data } = await api.get(`/orders/${encodeURIComponent(id)}`)
    return data?.order ?? null
  } catch (error) {
    throw toOrderError(error)
  }
}

/** Cancel an eligible order belonging to the logged-in customer. */
export async function cancelOrder(id, reason = '') {
  try {
    const payload = typeof reason === 'string' && reason.trim() ? { reason: reason.trim() } : {}
    const { data } = await api.patch(`/orders/${encodeURIComponent(id)}/cancel`, payload)
    return data?.order ?? null
  } catch (error) {
    throw toOrderError(error)
  }
}

/**
 * Admin order list with server-side search, status filter, sorting and
 * pagination. Returns { orders, total, page, pages, limit, sort }.
 */
export async function getAllOrders(params = {}) {
  try {
    const query = {}
    if (params.status && params.status !== 'all') query.status = params.status
    if (params.q && params.q.trim()) query.q = params.q.trim()
    if (params.sort) query.sort = params.sort
    if (params.page) query.page = params.page
    if (params.limit) query.limit = params.limit
    const { data } = await api.get('/orders/admin/all', { params: query })
    return {
      orders: Array.isArray(data?.orders) ? data.orders : [],
      total: Number(data?.total) || 0,
      page: Number(data?.page) || 1,
      pages: Number(data?.pages) || 1,
      limit: Number(data?.limit) || 10,
      sort: data?.sort ?? 'newest',
    }
  } catch (error) {
    throw toOrderError(error)
  }
}

/** Admin dashboard order counts + revenue per status. */
export async function getOrderStats() {
  try {
    const { data } = await api.get('/orders/admin/stats')
    return data?.stats ?? null
  } catch (error) {
    throw toOrderError(error)
  }
}

/** Complete order details for the admin order detail modal. */
export async function getAdminOrderById(id) {
  try {
    const { data } = await api.get(`/orders/admin/${encodeURIComponent(id)}`)
    return data?.order ?? null
  } catch (error) {
    throw toOrderError(error)
  }
}

export async function updateOrderStatus(id, status, note = '') {
  try {
    const payload = { status }
    if (typeof note === 'string' && note.trim()) payload.note = note.trim()
    const { data } = await api.patch(
      `/orders/admin/${encodeURIComponent(id)}/status`,
      payload,
    )
    return data?.order ?? null
  } catch (error) {
    throw toOrderError(error)
  }
}
