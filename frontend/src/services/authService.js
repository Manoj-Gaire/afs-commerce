import api from '../lib/api'

export class AuthError extends Error {
  constructor(message, { status, errors, cause } = {}) {
    super(message)
    this.name = 'AuthError'
    this.status = status
    if (errors) this.errors = errors
    if (cause) this.cause = cause
  }
}

const NETWORK_MESSAGE =
  'Unable to reach the server. Please check your connection and try again.'

function messageFromError(error) {
  const data = error?.response?.data
  if (
    data &&
    typeof data === 'object' &&
    typeof data.message === 'string' &&
    data.message.trim()
  ) {
    return data.message
  }
  if (error?.response) return 'The request could not be completed. Please try again.'
  if (error?.code === 'ECONNABORTED') return 'The request timed out. Please try again.'
  return NETWORK_MESSAGE
}

function toAuthError(error) {
  const status = error?.response?.status
  const data = error?.response?.data
  const errors = Array.isArray(data?.errors) ? data.errors : undefined
  return new AuthError(messageFromError(error), { status, errors, cause: error })
}

export async function register({ name, email, password }) {
  try {
    const { data } = await api.post('/auth/register', { name, email, password })
    return data
  } catch (error) {
    throw toAuthError(error)
  }
}

export async function login({ email, password }) {
  try {
    const { data } = await api.post('/auth/login', { email, password })
    return data
  } catch (error) {
    throw toAuthError(error)
  }
}

export async function logout() {
  try {
    const { data } = await api.post('/auth/logout')
    return data
  } catch (error) {
    if (error?.response?.status === 401) {
      return { success: true }
    }
    throw toAuthError(error)
  }
}

export async function forgotPassword(email) {
  try {
    const { data } = await api.post('/auth/forgot-password', { email })
    return data
  } catch (error) {
    throw toAuthError(error)
  }
}

export async function resetPassword({ token, password }) {
  try {
    const { data } = await api.post('/auth/reset-password', { token, password })
    return data
  } catch (error) {
    throw toAuthError(error)
  }
}

export async function getCurrentUser() {
  try {
    const { data } = await api.get('/auth/me')
    return data?.user ?? null
  } catch (error) {
    const status = error?.response?.status
    if (status === 401 || status === 403) return null
    throw toAuthError(error)
  }
}
