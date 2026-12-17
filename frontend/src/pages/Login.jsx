import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, Loader2, Lock, Mail } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { cn } from '../lib/cn'
import { emailPattern, fieldBase, fieldError, fieldIdle } from '../lib/formStyles'
import Button from '../components/ui/Button'
import ErrorMessage from '../components/ui/ErrorMessage'
import SuccessMessage from '../components/ui/SuccessMessage'
import LoadingSpinner from '../components/ui/LoadingSpinner'

const PUBLIC_PATHS = new Set(['/login', '/register', '/forgot-password', '/reset-password'])

function isAdminUser(user) {
  return user?.role === 'admin'
}

function resolveRedirect(from, user) {
  const fallback = isAdminUser(user) ? '/admin' : '/'
  if (!from || typeof from !== 'object' || !from.pathname) return fallback
  if (PUBLIC_PATHS.has(from.pathname)) return fallback

  const destination = `${from.pathname}${from.search ?? ''}${from.hash ?? ''}`
  // Never send a non-admin into an admin-only route after login.
  if (!isAdminUser(user) && from.pathname.startsWith('/admin')) return '/'
  // Admins default to dashboard unless they explicitly requested another page.
  if (isAdminUser(user) && from.pathname === '/') return '/admin'
  return destination
}

export default function Login() {
  const { user, isAuthenticated, loading, login, authError } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const redirectTo = resolveRedirect(location.state?.from, user)

  const [notice] = useState(() => {
    if (!location.state?.registered) return null
    return {
      email: typeof location.state.email === 'string' ? location.state.email : '',
      message:
        typeof location.state.message === 'string' && location.state.message.trim()
          ? location.state.message
          : 'Your account has been created successfully.',
    }
  })

  const [email, setEmail] = useState(notice?.email ?? '')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (location.state?.registered) {
      navigate(location.pathname, { replace: true })
    }
    // Clear the one-time registration notice from history; run on mount only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center rounded-2xl border border-line bg-paper p-8 shadow-sm">
        <LoadingSpinner showLabel label="Checking your session…" />
      </div>
    )
  }

  if (isAuthenticated) {
    return <Navigate to={redirectTo} replace />
  }

  const validate = () => {
    const next = {}
    const trimmedEmail = email.trim()

    if (!trimmedEmail) {
      next.email = 'Email address is required.'
    } else if (!emailPattern.test(trimmedEmail)) {
      next.email = 'Enter a valid email address.'
    }

    if (!password) {
      next.password = 'Password is required.'
    }

    return next
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setFormError('')

    const nextErrors = validate()
    setFieldErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) {
      return
    }

    setSubmitting(true)
    try {
      const signedInUser = await login({ email: email.trim(), password })
      navigate(resolveRedirect(location.state?.from, signedInUser), { replace: true })
    } catch (error) {
      setFormError(error?.message || 'Unable to sign in. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="rounded-2xl border border-line bg-paper p-6 shadow-sm sm:p-8">
      <div className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-bronze">
          Account
        </p>
        <h1 className="mt-2 font-display text-3xl tracking-tight text-ink">Welcome back</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Sign in to your AFS Commerce account to continue shopping.
        </p>
      </div>

      {notice ? (
        <SuccessMessage
          className="mb-5"
          title="Account created"
          message={`${notice.message} Please sign in to continue.`}
        />
      ) : null}

      {authError ? (
        <ErrorMessage className="mb-5" title="Session check failed" message={authError} />
      ) : null}

      {formError ? (
        <ErrorMessage className="mb-5" title="Sign in failed" message={formError} />
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label
            htmlFor="email"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-ink/70"
          >
            Email address
          </label>
          <div className="relative">
            <Mail
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value)
                if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }))
              }}
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? 'email-error' : undefined}
              className={cn(fieldBase, 'pl-10 pr-3', fieldErrors.email ? fieldError : fieldIdle)}
            />
          </div>
          {fieldErrors.email ? (
            <p id="email-error" className="mt-1.5 text-xs text-red-600">
              {fieldErrors.email}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="password"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-ink/70"
          >
            Password
          </label>
          <div className="relative">
            <Lock
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value)
                if (fieldErrors.password)
                  setFieldErrors((prev) => ({ ...prev, password: undefined }))
              }}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? 'password-error' : undefined}
              className={cn(fieldBase, 'pl-10 pr-11', fieldErrors.password ? fieldError : fieldIdle)}
            />
            <button
              type="button"
              onClick={() => setShowPassword((visible) => !visible)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
              className="absolute right-1.5 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted transition-colors hover:bg-ink/5 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze/60"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
          {fieldErrors.password ? (
            <p id="password-error" className="mt-1.5 text-xs text-red-600">
              {fieldErrors.password}
            </p>
          ) : null}
        </div>

        <div className="flex items-center justify-end pt-1">
          <Link
            to="/forgot-password"
            className="text-sm font-medium text-ink/70 underline-offset-4 transition-colors hover:text-bronze-dark hover:underline"
          >
            Forgot password?
          </Link>
        </div>

        <Button type="submit" size="lg" fullWidth disabled={submitting} aria-busy={submitting}>
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Signing in…
            </>
          ) : (
            'Sign in'
          )}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        New to AFS Commerce?{' '}
        <Link
          to="/register"
          className="font-medium text-ink underline-offset-4 transition-colors hover:text-bronze-dark hover:underline"
        >
          Create an account
        </Link>
      </p>
    </div>
  )
}
