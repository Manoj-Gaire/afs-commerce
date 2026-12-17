import api from '../lib/api'
import { normalizeProduct, normalizeProducts, normalizeCategoryKey } from '../lib/products'

export class ProductError extends Error {
  constructor(message, { status, errors, cause } = {}) {
    super(message)
    this.name = 'ProductError'
    this.status = status
    if (errors) this.errors = errors
    if (cause) this.cause = cause
  }
}

function toProductError(error) {
  const data = error?.response?.data
  const message =
    typeof data?.message === 'string' && data.message.trim()
      ? data.message
      : error?.response
        ? 'The request could not be completed. Please try again.'
        : error?.code === 'ECONNABORTED'
          ? 'The request timed out. Please try again.'
          : 'Unable to reach the server. Please check your connection and try again.'
  return new ProductError(message, {
    status: error?.response?.status,
    errors: Array.isArray(data?.errors) ? data.errors : undefined,
    cause: error,
  })
}

function toQueryParams({
  category,
  q,
  search,
  sort,
  sale,
  minPrice,
  maxPrice,
  limit,
  includeInactive,
  subcategory,
  brand,
  color,
  size,
  inStock,
  skip,
} = {}) {
  const params = {}
  const categoryKey = category ? normalizeCategoryKey(category) : null
  if (categoryKey) params.category = categoryKey
  const query = (q ?? search ?? '').toString().trim()
  if (query) params.q = query
  if (sort) params.sort = sort
  if (sale) params.sale = '1'
  if (minPrice !== undefined && minPrice !== '' && minPrice !== null) params.minPrice = minPrice
  if (maxPrice !== undefined && maxPrice !== '' && maxPrice !== null) params.maxPrice = maxPrice
  if (limit) params.limit = limit
  if (includeInactive) params.includeInactive = '1'
  if (subcategory) params.subcategory = subcategory
  if (brand) params.brand = brand
  if (color) params.color = color
  if (size) params.size = size
  if (inStock) params.inStock = 'true'
  if (skip) params.skip = skip
  return params
}

export async function getProducts(options = {}) {
  try {
    const { data } = await api.get('/products', {
      params: toQueryParams(options),
    })
    return normalizeProducts(data?.products)
  } catch (error) {
    throw toProductError(error)
  }
}

export async function getProductById(id) {
  try {
    const { data } = await api.get(`/products/${encodeURIComponent(id)}`)
    return normalizeProduct(data?.product)
  } catch (error) {
    throw toProductError(error)
  }
}

export async function getProductSuggestions(options = {}) {
  try {
    const { data } = await api.get('/products/search/suggestions', {
      params: { q: options.q ?? '', limit: options.limit ?? 10 },
    })
    return data?.suggestions ?? []
  } catch (error) {
    throw toProductError(error)
  }
}

export async function getProductMeta() {
  try {
    const { data } = await api.get('/products/meta')
    return data?.meta ?? { categories: [], subcategories: [], brands: [], colors: [], sizes: [] }
  } catch (error) {
    throw toProductError(error)
  }
}

// --- Admin operations (require an admin session cookie) ---

function buildProductFormData(payload, files) {
  const form = new FormData()
  for (const [key, value] of Object.entries(payload ?? {})) {
    if (value === undefined) continue
    if (value === null) {
      form.append(key, '')
    } else if (Array.isArray(value)) {
      // JSON keeps values containing commas intact; the backend accepts both
      // JSON arrays and comma-separated strings for multipart fields.
      form.append(key, JSON.stringify(value))
    } else {
      form.append(key, String(value))
    }
  }
  if (Array.isArray(files)) {
    for (const file of files) {
      if (file) form.append('images', file)
    }
  }
  return form
}

// Never set the multipart Content-Type manually for FormData bodies: the
// browser/Axios must generate the header (including the boundary) itself.
export async function createProduct(payload, files = [], onProgress) {
  try {
    const { data } = await api.post('/products', buildProductFormData(payload, files), {
      onUploadProgress: (progressEvent) => {
        if (onProgress) {
          const percent = Math.round(
            (progressEvent.loaded * 100) / (progressEvent.total ?? 1),
          )
          onProgress(percent)
        }
      },
    })
    return normalizeProduct(data?.product)
  } catch (error) {
    throw toProductError(error)
  }
}

export async function updateProduct(id, payload, files = [], onProgress) {
  try {
    const { data } = await api.put(
      `/products/${encodeURIComponent(id)}`,
      buildProductFormData(payload, files),
      {
        onUploadProgress: (progressEvent) => {
          if (onProgress) {
            const percent = Math.round(
              (progressEvent.loaded * 100) / (progressEvent.total ?? 1),
            )
            onProgress(percent)
          }
        },
      },
    )
    return normalizeProduct(data?.product)
  } catch (error) {
    throw toProductError(error)
  }
}

export async function deleteProduct(id) {
  try {
    const { data } = await api.delete(`/products/${encodeURIComponent(id)}`)
    return data
  } catch (error) {
    throw toProductError(error)
  }
}

export async function updateProductStock(id, stock) {
  try {
    const { data } = await api.patch(`/products/${encodeURIComponent(id)}/stock`, { stock })
    return normalizeProduct(data?.product)
  } catch (error) {
    throw toProductError(error)
  }
}

// --- Admin image management (require an admin session cookie) ---

function buildImageFormData(files) {
  const form = new FormData()
  for (const file of files ?? []) {
    if (file) form.append('images', file)
  }
  return form
}

export async function addProductImages(id, files = [], onProgress) {
  try {
    const { data } = await api.post(
      `/products/${encodeURIComponent(id)}/images`,
      buildImageFormData(files),
      {
        onUploadProgress: (progressEvent) => {
          if (onProgress) {
            const percent = Math.round(
              (progressEvent.loaded * 100) / (progressEvent.total ?? 1),
            )
            onProgress(percent)
          }
        },
      },
    )
    return normalizeProduct(data?.product)
  } catch (error) {
    throw toProductError(error)
  }
}

export async function removeProductImages(id, { imageIds = [], imageUrls = [] } = {}) {
  try {
    const { data } = await api.put(`/products/${encodeURIComponent(id)}/images`, {
      imageIds,
      imageUrls,
    })
    return normalizeProduct(data?.product)
  } catch (error) {
    throw toProductError(error)
  }
}

export async function removeProductImage(id, imageId) {
  try {
    const { data } = await api.delete(
      `/products/${encodeURIComponent(id)}/images/${encodeURIComponent(imageId)}`,
    )
    return normalizeProduct(data?.product)
  } catch (error) {
    throw toProductError(error)
  }
}

export async function setProductPrimaryImage(id, imageId) {
  try {
    const { data } = await api.patch(
      `/products/${encodeURIComponent(id)}/images/${encodeURIComponent(imageId)}/primary`,
    )
    return normalizeProduct(data?.product)
  } catch (error) {
    throw toProductError(error)
  }
}

export async function toggleProductActive(id) {
  try {
    const { data } = await api.patch(`/products/${encodeURIComponent(id)}/toggle-active`)
    return normalizeProduct(data?.product)
  } catch (error) {
    throw toProductError(error)
  }
}
