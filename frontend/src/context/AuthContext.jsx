import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { SESSION_EXPIRED_EVENT } from '../lib/api'
import {
  getCurrentUser,
  login as loginRequest,
  logout as logoutRequest,
  register as registerRequest,
} from '../services/authService'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [status, setStatus] = useState('loading')
  const [authError, setAuthError] = useState('')
  const statusRef = useRef(status)
  statusRef.current = status

  useEffect(() => {
    let active = true

    const loadSession = async () => {
      try {
        const current = await getCurrentUser()
        if (!active) return
        setUser(current)
        setStatus(current ? 'authenticated' : 'unauthenticated')
        setAuthError('')
      } catch (error) {
        if (!active) return
        setUser(null)
        setStatus('unauthenticated')
        setAuthError(error?.message || 'Unable to verify your session.')
      }
    }

    loadSession()
    return () => {
      active = false
    }
  }, [])

  // Mid-session expiry: the API layer dispatches this when a request returns
  // 401 while signed in (expired/revoked cookie). Drop the stale user so
  // ProtectedRoute redirects to /login with an explanation.
  useEffect(() => {
    const onSessionExpired = () => {
      if (statusRef.current !== 'authenticated') return
      setUser(null)
      setStatus('unauthenticated')
      setAuthError('Your session has expired. Please sign in again.')
    }
    window.addEventListener(SESSION_EXPIRED_EVENT, onSessionExpired)
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onSessionExpired)
  }, [])

  const login = useCallback(async (credentials) => {
    const data = await loginRequest(credentials)
    const current = data?.user ?? null
    if (!current) {
      throw new Error('The server did not return a user after sign in.')
    }
    setUser(current)
    setStatus('authenticated')
    setAuthError('')
    return current
  }, [])

  const register = useCallback((payload) => registerRequest(payload), [])

  const logout = useCallback(async () => {
    try {
      await logoutRequest()
    } catch {
      /* clear the client state even if the request fails */
    }
    setUser(null)
    setStatus('unauthenticated')
    setAuthError('')
  }, [])

  const refresh = useCallback(async () => {
    const current = await getCurrentUser()
    setUser(current)
    setStatus(current ? 'authenticated' : 'unauthenticated')
    return current
  }, [])

  const value = useMemo(
    () => ({
      user,
      status,
      authError,
      loading: status === 'loading',
      isAuthenticated: status === 'authenticated' && Boolean(user),
      login,
      register,
      logout,
      refresh,
    }),
    [user, status, authError, login, register, logout, refresh],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
