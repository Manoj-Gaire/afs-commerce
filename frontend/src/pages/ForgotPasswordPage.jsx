import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Loader2, Mail } from 'lucide-react'
import { cn } from '../lib/cn'
import { emailPattern, fieldBase, fieldError, fieldIdle } from '../lib/formStyles'
import Button from '../components/ui/Button'
import ErrorMessage from '../components/ui/ErrorMessage'
import SuccessMessage from '../components/ui/SuccessMessage'
import { forgotPassword } from '../services/authService'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [fieldErrorMessage, setFieldErrorMessage] = useState('')
  const [formError, setFormError] = useState('')
  const [sent, setSent] = useState(false)
  const [sentMessage, setSentMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()
    setFormError('')
    const cleanEmail = email.trim()
    if (!cleanEmail) {
      setFieldErrorMessage('Email address is required.')
      return
    }
    if (!emailPattern.test(cleanEmail)) {
      setFieldErrorMessage('Enter a valid email address.')
      return
    }
    setFieldErrorMessage('')
    setSubmitting(true)
    try {
      const data = await forgotPassword(cleanEmail)
      setSent(true)
      setSentMessage(
        data?.message ||
          'If an account exists for that email address, a password reset link has been sent.',
      )
    } catch (error) {
      setFormError(error?.message || 'Unable to request a password reset. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="animate-fade-up rounded-3xl border border-line bg-paper p-6 shadow-card sm:p-9">
      <div className="mb-7">
        <span className="eyebrow">Password help</span>
        <h1 className="mt-3 font-display text-[2.1rem] leading-[1.08] tracking-[-0.02em] text-ink">
          Reset your password
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-muted">
          Enter the email address you used to register. We will email you a secure link to choose
          a new password.
        </p>
      </div>

      {formError ? (
        <ErrorMessage className="mb-5" title="Request failed" message={formError} />
      ) : null}

      {sent ? (
        <>
          <SuccessMessage className="mb-5" title="Check your email" message={sentMessage} />
          <Button as={Link} to="/login" variant="secondary" fullWidth>
            Back to sign in
          </Button>
        </>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label
              htmlFor="forgot-email"
              className="mb-1.5 block text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-ink/60"
            >
              Email address
            </label>
            <div className="relative">
              <Mail
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                id="forgot-email"
                name="email"
                type="email"
                autoComplete="email"
                inputMode="email"
                placeholder="you@example.com"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value)
                  if (fieldErrorMessage) setFieldErrorMessage('')
                }}
                aria-invalid={Boolean(fieldErrorMessage)}
                aria-describedby={fieldErrorMessage ? 'forgot-email-error' : undefined}
                className={cn(fieldBase, 'pl-10 pr-3', fieldErrorMessage ? fieldError : fieldIdle)}
              />
            </div>
            {fieldErrorMessage ? (
              <p id="forgot-email-error" className="mt-1.5 text-xs text-red-600">
                {fieldErrorMessage}
              </p>
            ) : null}
          </div>

          <Button type="submit" size="lg" fullWidth disabled={submitting} aria-busy={submitting}>
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Sending…
              </>
            ) : (
              <>
                Send reset link
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </>
            )}
          </Button>
        </form>
      )}

      <p className="mt-7 border-t border-line pt-5 text-center text-sm text-muted">
        Remembered your password?{' '}
        <Link
          to="/login"
          className="font-semibold text-ink underline-offset-4 transition-colors hover:text-bronze-dark hover:underline"
        >
          Sign in
        </Link>
      </p>
    </div>
  )
}
