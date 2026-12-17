import { useMemo, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, Loader2, Lock, Mail, User } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { cn } from '../lib/cn'
import { emailPattern, fieldBase, fieldError, fieldIdle } from '../lib/formStyles'
import Button from '../components/ui/Button'
import ErrorMessage from '../components/ui/ErrorMessage'
import LoadingSpinner from '../components/ui/LoadingSpinner'

const strengthLevels = [
  { label: 'Very weak', bar: 'bg-red-400', text: 'text-red-600' },
  { label: 'Weak', bar: 'bg-red-400', text: 'text-red-600' },
  { label: 'Fair', bar: 'bg-amber-400', text: 'text-amber-600' },
  { label: 'Good', bar: 'bg-bronze', text: 'text-bronze-dark' },
  { label: 'Strong', bar: 'bg-emerald-500', text: 'text-emerald-700' },
]

export default function Register() {
  const { user, isAuthenticated, loading, register } = useAuth()
  const navigate = useNavigate()

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [acceptTerms, setAcceptTerms] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const strength = useMemo(() => {
    if (!password) return null
    let score = 0
    if (password.length >= 8) score += 1
    if (password.length >= 12) score += 1
    if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1
    if (/\d/.test(password)) score += 1
    if (/[^A-Za-z0-9]/.test(password)) score += 1
    const level = Math.min(score, 4)
    return { level, meta: strengthLevels[level] }
  }, [password])

  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center rounded-2xl border border-line bg-paper p-8 shadow-sm">
        <LoadingSpinner showLabel label="Checking your session…" />
      </div>
    )
  }

  if (isAuthenticated) {
    return <Navigate to={user?.role === 'admin' ? '/admin' : '/'} replace />
  }

  const clearFieldError = (field) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  const validate = () => {
    const next = {}
    const cleanName = name.trim().replace(/\s+/g, ' ')
    const cleanEmail = email.trim()

    if (!cleanName) {
      next.name = 'Full name is required.'
    } else if (cleanName.length < 2) {
      next.name = 'Full name must be at least 2 characters.'
    }

    if (!cleanEmail) {
      next.email = 'Email address is required.'
    } else if (!emailPattern.test(cleanEmail)) {
      next.email = 'Enter a valid email address.'
    }

    if (!password) {
      next.password = 'Password is required.'
    } else if (password.length < 8) {
      next.password = 'Password must be at least 8 characters.'
    }

    if (!confirmPassword) {
      next.confirmPassword = 'Please confirm your password.'
    } else if (confirmPassword !== password) {
      next.confirmPassword = 'Passwords do not match.'
    }

    if (!acceptTerms) {
      next.terms = 'You must accept the Terms and Conditions to continue.'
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

    const cleanName = name.trim().replace(/\s+/g, ' ')
    const cleanEmail = email.trim().toLowerCase()

    setSubmitting(true)
    try {
      const data = await register({ name: cleanName, email: cleanEmail, password })
      navigate('/login', {
        replace: true,
        state: {
          registered: true,
          email: cleanEmail,
          message: data?.message || 'Your account has been created successfully.',
        },
      })
    } catch (error) {
      if (Array.isArray(error?.errors) && error.errors.length > 0) {
        const mapped = {}
        for (const detail of error.errors) {
          if (detail?.field) mapped[detail.field] = detail.message
        }
        setFieldErrors((prev) => ({ ...prev, ...mapped }))
      }
      setFormError(error?.message || 'Unable to create your account. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="rounded-2xl border border-line bg-paper p-6 shadow-sm sm:p-8">
      <div className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-bronze">
          Create account
        </p>
        <h1 className="mt-2 font-display text-3xl tracking-tight text-ink">Join AFS Commerce</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Create your account to shop, track orders, and save your favourite pieces.
        </p>
      </div>

      {formError ? (
        <ErrorMessage className="mb-5" title="Registration failed" message={formError} />
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label
            htmlFor="name"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-ink/70"
          >
            Full name
          </label>
          <div className="relative">
            <User
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              id="name"
              name="name"
              type="text"
              autoComplete="name"
              placeholder="Your full name"
              value={name}
              onChange={(event) => {
                setName(event.target.value)
                clearFieldError('name')
              }}
              aria-invalid={Boolean(fieldErrors.name)}
              aria-describedby={fieldErrors.name ? 'name-error' : undefined}
              className={cn(fieldBase, 'pl-10 pr-3', fieldErrors.name ? fieldError : fieldIdle)}
            />
          </div>
          {fieldErrors.name ? (
            <p id="name-error" className="mt-1.5 text-xs text-red-600">
              {fieldErrors.name}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="register-email"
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
              id="register-email"
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value)
                clearFieldError('email')
              }}
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? 'register-email-error' : undefined}
              className={cn(fieldBase, 'pl-10 pr-3', fieldErrors.email ? fieldError : fieldIdle)}
            />
          </div>
          {fieldErrors.email ? (
            <p id="register-email-error" className="mt-1.5 text-xs text-red-600">
              {fieldErrors.email}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="register-password"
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
              id="register-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Create a password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value)
                clearFieldError('password')
                if (fieldErrors.confirmPassword) clearFieldError('confirmPassword')
              }}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={
                fieldErrors.password ? 'register-password-error' : 'password-hint'
              }
              className={cn(
                fieldBase,
                'pl-10 pr-11',
                fieldErrors.password ? fieldError : fieldIdle,
              )}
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
            <p id="register-password-error" className="mt-1.5 text-xs text-red-600">
              {fieldErrors.password}
            </p>
          ) : (
            <p id="password-hint" className="mt-1.5 text-xs text-muted">
              Use at least 8 characters.
            </p>
          )}

          {strength ? (
            <div className="mt-2">
              <div className="flex gap-1.5" aria-hidden="true">
                {[0, 1, 2, 3].map((index) => (
                  <span
                    key={index}
                    className={cn(
                      'h-1 flex-1 rounded-full transition-colors',
                      index < strength.level ? strength.meta.bar : 'bg-line',
                    )}
                  />
                ))}
              </div>
              <p
                className={cn('mt-1 text-xs font-medium', strength.meta.text)}
                aria-live="polite"
              >
                {strength.meta.label} password
              </p>
            </div>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="register-confirm-password"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-ink/70"
          >
            Confirm password
          </label>
          <div className="relative">
            <Lock
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              id="register-confirm-password"
              name="confirmPassword"
              type={showConfirmPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Re-enter your password"
              value={confirmPassword}
              onChange={(event) => {
                setConfirmPassword(event.target.value)
                clearFieldError('confirmPassword')
              }}
              aria-invalid={Boolean(fieldErrors.confirmPassword)}
              aria-describedby={
                fieldErrors.confirmPassword ? 'register-confirm-error' : undefined
              }
              className={cn(
                fieldBase,
                'pl-10 pr-11',
                fieldErrors.confirmPassword ? fieldError : fieldIdle,
              )}
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword((visible) => !visible)}
              aria-label={
                showConfirmPassword ? 'Hide password confirmation' : 'Show password confirmation'
              }
              aria-pressed={showConfirmPassword}
              className="absolute right-1.5 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted transition-colors hover:bg-ink/5 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze/60"
            >
              {showConfirmPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
          {fieldErrors.confirmPassword ? (
            <p id="register-confirm-error" className="mt-1.5 text-xs text-red-600">
              {fieldErrors.confirmPassword}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="register-terms"
            className="flex cursor-pointer items-start gap-2.5 text-sm text-ink/70"
          >
            <input
              id="register-terms"
              name="terms"
              type="checkbox"
              checked={acceptTerms}
              onChange={(event) => {
                setAcceptTerms(event.target.checked)
                clearFieldError('terms')
              }}
              aria-invalid={Boolean(fieldErrors.terms)}
              aria-describedby={fieldErrors.terms ? 'terms-error' : undefined}
              className="mt-0.5 h-4 w-4 rounded border-line accent-bronze focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze/60"
            />
            <span>I agree to the AFS Commerce Terms and Conditions.</span>
          </label>
          {fieldErrors.terms ? (
            <p id="terms-error" className="mt-1.5 text-xs text-red-600">
              {fieldErrors.terms}
            </p>
          ) : null}
        </div>

        <Button type="submit" size="lg" fullWidth disabled={submitting} aria-busy={submitting}>
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Creating account…
            </>
          ) : (
            'Create account'
          )}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        Already have an account?{' '}
        <Link
          to="/login"
          className="font-medium text-ink underline-offset-4 transition-colors hover:text-bronze-dark hover:underline"
        >
          Login
        </Link>
      </p>
    </div>
  )
}
