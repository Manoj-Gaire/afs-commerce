import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, Eye, EyeOff, Loader2, Lock } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { cn } from '../lib/cn'
import { fieldBase, fieldError, fieldIdle } from '../lib/formStyles'
import Button from '../components/ui/Button'
import ErrorMessage from '../components/ui/ErrorMessage'
import { resetPassword } from '../services/authService'

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') ?? ''
  const navigate = useNavigate()
  const { refresh } = useAuth()

  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()
    setFormError('')
    const next = {}
    if (!password) next.password = 'Password is required.'
    else if (password.length < 8) next.password = 'Password must be at least 8 characters.'
    if (!confirmPassword) next.confirmPassword = 'Please confirm your new password.'
    else if (confirmPassword !== password) next.confirmPassword = 'Passwords do not match.'
    setFieldErrors(next)
    if (Object.keys(next).length > 0) return

    setSubmitting(true)
    try {
      await resetPassword({ token, password })
      // The reset endpoint signs the user in; sync auth state, then go home.
      await refresh().catch(() => null)
      navigate('/', { replace: true })
    } catch (error) {
      if (Array.isArray(error?.errors)) {
        const mapped = {}
        for (const detail of error.errors) {
          if (detail?.field) mapped[detail.field] = detail.message
        }
        setFieldErrors((prev) => ({ ...prev, ...mapped }))
      }
      setFormError(error?.message || 'Unable to reset your password. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const passwordField = (id, label, value, setValue, error, autoComplete) => (
    <div>
      <label
        htmlFor={id}
        className="mb-1.5 block text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-ink/60"
      >
        {label}
      </label>
      <div className="relative">
        <Lock
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
          aria-hidden="true"
        />
        <input
          id={id}
          name={id}
          type={showPassword ? 'text' : 'password'}
          autoComplete={autoComplete}
          placeholder={label === 'New password' ? 'At least 8 characters' : 'Re-enter your new password'}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className={cn(fieldBase, 'pl-10 pr-11', error ? fieldError : fieldIdle)}
        />
        <button
          type="button"
          onClick={() => setShowPassword((visible) => !visible)}
          aria-label={showPassword ? 'Hide password' : 'Show password'}
          aria-pressed={showPassword}
          className="absolute right-1.5 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-muted transition-colors hover:bg-ink/5 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze/60"
        >
          {showPassword ? (
            <EyeOff className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Eye className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-xs text-red-600">
          {error}
        </p>
      ) : null}
    </div>
  )

  return (
    <div className="animate-fade-up rounded-3xl border border-line bg-paper p-6 shadow-card sm:p-9">
      <div className="mb-7">
        <span className="eyebrow">Password help</span>
        <h1 className="mt-3 font-display text-[2.1rem] leading-[1.08] tracking-[-0.02em] text-ink">
          Choose a new password
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-muted">
          Use at least 8 characters. After resetting, you will be signed in automatically.
        </p>
      </div>

      {!token ? (
        <>
          <ErrorMessage
            className="mb-5"
            title="Reset link missing"
            message="This page needs a reset link from your email. Please request a new one."
          />
          <Button as={Link} to="/forgot-password" size="lg" fullWidth>
            Request a new reset link
          </Button>
        </>
      ) : (
        <>
          {formError ? (
            <ErrorMessage className="mb-5" title="Reset failed" message={formError} />
          ) : null}
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {passwordField(
              'reset-password',
              'New password',
              password,
              setPassword,
              fieldErrors.password,
              'new-password',
            )}
            {passwordField(
              'reset-confirm-password',
              'Confirm new password',
              confirmPassword,
              setConfirmPassword,
              fieldErrors.confirmPassword,
              'new-password',
            )}
            <Button type="submit" size="lg" fullWidth disabled={submitting} aria-busy={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Resetting…
                </>
              ) : (
                <>
                  Reset password
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </>
              )}
            </Button>
          </form>
        </>
      )}

      <p className="mt-7 border-t border-line pt-5 text-center text-sm text-muted">
        <Link
          to="/login"
          className="font-semibold text-ink underline-offset-4 transition-colors hover:text-bronze-dark hover:underline"
        >
          Back to sign in
        </Link>
      </p>
    </div>
  )
}
