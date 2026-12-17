import api from '../lib/api'

export class SiteError extends Error {
  constructor(message, { status, errors, cause } = {}) {
    super(message)
    this.name = 'SiteError'
    this.status = status
    if (errors) this.errors = errors
    if (cause) this.cause = cause
  }
}

function toSiteError(error) {
  const data = error?.response?.data
  const message =
    typeof data?.message === 'string' && data.message.trim()
      ? data.message
      : error?.response
        ? 'The request could not be completed. Please try again.'
        : error?.code === 'ECONNABORTED'
          ? 'The request timed out. Please try again.'
          : 'Unable to reach the server. Please check your connection and try again.'
  return new SiteError(message, {
    status: error?.response?.status,
    errors: Array.isArray(data?.errors) ? data.errors : undefined,
    cause: error,
  })
}

export async function subscribeNewsletter(email) {
  try {
    const { data } = await api.post('/newsletter/subscribe', { email })
    return data
  } catch (error) {
    throw toSiteError(error)
  }
}

export async function sendContactMessage({ name, email, message }) {
  try {
    const { data } = await api.post('/contact', { name, email, message })
    return data
  } catch (error) {
    throw toSiteError(error)
  }
}
