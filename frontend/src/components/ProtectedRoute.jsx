import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import LoadingSpinner from './ui/LoadingSpinner'

export default function ProtectedRoute({ children, allowedRoles }) {
  const { user, isAuthenticated, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas px-4">
        <LoadingSpinner showLabel label="Checking your session…" />
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  if (Array.isArray(allowedRoles) && allowedRoles.length > 0) {
    const role = user?.role
    if (!allowedRoles.includes(role)) {
      // Keep users inside their permitted area instead of exposing a forbidden page.
      const fallback = role === 'admin' ? '/admin' : '/'
      return <Navigate to={fallback} replace />
    }
  }

  return children ?? <Outlet />
}
