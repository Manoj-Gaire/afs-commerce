import axios from 'axios'
import { API_BASE_URL } from '../config'

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 20000,
  headers: {
    // No default Content-Type: Axios sends application/json for plain-object
    // bodies automatically, while FormData must pass through untouched so the
    // browser sets multipart/form-data with the correct boundary itself.
    Accept: 'application/json',
  },
})

export const SESSION_EXPIRED_EVENT = 'afs:session-expired'

const AUTH_ENTRYPOINTS = ['/auth/login', '/auth/register', '/auth/forgot-password', '/auth/reset-password']

// When the session cookie expires or is revoked mid-session, every API call
// starts returning 401. Notify AuthContext so it drops the stale user and
// ProtectedRoute redirects to /login instead of stranding the user on a
// broken page. Login/registration failures are expected 401s and excluded.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error?.config?.url ?? ''
    const isAuthEntrypoint = AUTH_ENTRYPOINTS.some((path) => url.includes(path))
    if (error?.response?.status === 401 && !isAuthEntrypoint && typeof window !== 'undefined') {
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT))
    }
    return Promise.reject(error)
  },
)

export default api
