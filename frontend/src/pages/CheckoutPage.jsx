
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import {
  CheckCircle2,
  Globe,
  Loader2,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  ShieldCheck,
  ShoppingBag,
  Truck,
  User,
} from 'lucide-react'
import Container from '../components/ui/Container'
import SectionHeading from '../components/ui/SectionHeading'
import Button from '../components/ui/Button'
import ErrorMessage from '../components/ui/ErrorMessage'
import { formatPrice } from '../lib/format'
import { cn } from '../lib/cn'
import { fieldBase, fieldError, fieldIdle } from '../lib/formStyles'
import { FREE_SHIPPING_THRESHOLD, computeDeliveryCharge } from '../lib/shipping'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { useToast } from '../components/ui/Toast'
import LoadingSpinner from '../components/ui/LoadingSpinner'
import { createOrder, validateCheckout } from '../services/orderService'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const labelClass =
  'mb-1.5 block text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-ink/60'

const iconClass =
  'pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted'

function createRequestId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `req-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

export default function CheckoutPage() {
  const { user } = useAuth()
  const { toast } = useToast()
  const { items, loading: cartLoading, subtotal, clearCart } = useCart()
  const navigate = useNavigate()

  // One idempotency key per checkout session; retries reuse it so a network
  // blip never results in a duplicate order.
  const [requestId] = useState(createRequestId)

  const [form, setForm] = useState({
    name: user?.name ?? '',
    email: user?.email ?? '',
    phone: '',
    altPhone: '',
    province: '',
    district: '',
    address: '',
    landmark: '',
    city: '',
    country: 'Nepal',
    instructions: '',
  })
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  // Set once an order has been placed from this checkout; prevents the
  // "empty cart" redirect from firing between clearCart() and the
  // navigate() to the order page.
  const [orderCompleted, setOrderCompleted] = useState(false)
  // Server-validated order summary (prices, stock, delivery). `orderSummary`
  // drives the displayed totals; `checkoutValidated` gates order placement so
  // the first click only reviews/confirms and a second click actually orders.
  const [orderSummary, setOrderSummary] = useState(null)
  const [checkoutValidated, setCheckoutValidated] = useState(false)
  const [summaryLoading, setSummaryLoading] = useState(false)
  const [summaryError, setSummaryError] = useState('')

  const shippingFee = computeDeliveryCharge(subtotal)
  const total = useMemo(() => subtotal + shippingFee, [subtotal, shippingFee])

  // Fetch server-validated pricing/stock when the page mounts or cart changes.
  // Prices and stock are always validated by the backend; the frontend never
  // trusts client-submitted totals. Hooks must run before any early return.
  const fetchSummary = useCallback(async () => {
    setCheckoutValidated(false)
    if (items.length === 0) {
      setOrderSummary(null)
      return
    }
    setSummaryLoading(true)
    setSummaryError('')
    try {
      const data = await validateCheckout({
        items: items.map((item) => ({
          productId: item.id,
          quantity: item.quantity,
          selectedSize: item.selectedSize ?? '',
          selectedColor: item.selectedColor ?? '',
        })),
      })
      setOrderSummary(data)
    } catch (error) {
      setSummaryError(
        error?.message ||
          'Unable to validate cart. Please refresh and try again.',
      )
    } finally {
      setSummaryLoading(false)
    }
  }, [items])

  useEffect(() => {
    fetchSummary()
  }, [fetchSummary])

  if (cartLoading) {
    return (
      <Container className="flex justify-center py-24">
        <LoadingSpinner showLabel label="Loading your cart…" />
      </Container>
    )
  }

  if (items.length === 0 && !submitting && !orderCompleted) {
    return <Navigate to="/shop" replace />
  }

  const setField = (field) => (event) => {
    setForm((prev) => ({ ...prev, [field]: event.target.value }))
    setFieldErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev))
    // Any edit after a successful server review invalidates the confirmation
    // summary so the customer must review the updated order before placing it.
    setCheckoutValidated(false)
  }

  const validate = () => {
    const next = {}
    if (!form.name.trim()) next.name = 'Full name is required.'
    else if (form.name.trim().length > 80) next.name = 'Full name must be 80 characters or fewer.'

    if (!form.email.trim()) next.email = 'Email address is required.'
    else if (!EMAIL_PATTERN.test(form.email.trim())) next.email = 'Please enter a valid email address.'
    else if (form.email.trim().length > 120) next.email = 'Email address must be 120 characters or fewer.'

    const digits = form.phone.replace(/\D/g, '')
    if (!form.phone.trim()) next.phone = 'Phone number is required.'
    else if (digits.length < 7) next.phone = 'Please enter a valid phone number.'
    else if (form.phone.trim().length > 30) next.phone = 'Phone number must be 30 characters or fewer.'

    const altDigits = form.altPhone.replace(/\D/g, '')
    if (form.altPhone.trim()) {
      if (altDigits.length < 7) next.altPhone = 'Please enter a valid alternative phone number.'
      else if (form.altPhone.trim().length > 30) {
        next.altPhone = 'Alternative phone number must be 30 characters or fewer.'
      }
    }

    if (!form.province.trim()) next.province = 'Province is required.'
    else if (form.province.trim().length > 80) next.province = 'Province must be 80 characters or fewer.'

    if (!form.district.trim()) next.district = 'District is required.'
    else if (form.district.trim().length > 80) next.district = 'District must be 80 characters or fewer.'

    if (!form.address.trim()) next.address = 'Full delivery address is required.'
    else if (form.address.trim().length > 250) next.address = 'Delivery address is too long.'

    if (form.landmark.trim().length > 250) {
      next.landmark = 'Landmark must be 250 characters or fewer.'
    }

    if (!form.city.trim()) next.city = 'City / Municipality is required.'
    else if (form.city.trim().length > 80) next.city = 'City / Municipality must be 80 characters or fewer.'

    if (!form.country.trim()) next.country = 'Country is required.'
    else if (form.country.trim().length > 80) next.country = 'Country must be 80 characters or fewer.'

    if (form.instructions.trim().length > 500) {
      next.instructions = 'Delivery instructions must be 500 characters or fewer.'
    }
    return next
  }

  const shippingAddressFromForm = () => ({
    name: form.name.trim(),
    email: form.email.trim(),
    phone: form.phone.trim(),
    altPhone: form.altPhone.trim(),
    province: form.province.trim(),
    district: form.district.trim(),
    city: form.city.trim(),
    address: form.address.trim(),
    landmark: form.landmark.trim(),
    country: form.country.trim(),
    instructions: form.instructions.trim(),
  })

  const handleSubmit = async (event) => {
    event.preventDefault()
    setFormError('')
    const nextErrors = validate()
    setFieldErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    // First submit validates the cart against the server (stock, prices,
    // deleted products). Only after that summary exists does a second submit
    // place the order, so an accidental click never creates an order.
    if (!checkoutValidated) {
      setSummaryLoading(true)
      setSummaryError('')
      try {
        const data = await validateCheckout({
          items: items.map((item) => ({
            productId: item.id,
            quantity: item.quantity,
            selectedSize: item.selectedSize ?? '',
            selectedColor: item.selectedColor ?? '',
          })),
          shippingAddress: shippingAddressFromForm(),
        })
        setOrderSummary(data)
        setCheckoutValidated(true)
        toast({
          type: 'success',
          title: 'Checkout validated',
          message: 'Your cart has been verified. Review the summary and confirm your order.',
        })
      } catch (error) {
        if (Array.isArray(error?.errors)) {
          const mapped = {}
          for (const detail of error.errors) {
            if (detail?.field) mapped[detail.field.split('.').pop()] = detail.message
          }
          setFieldErrors((prev) => ({ ...prev, ...mapped }))
        }
        setFormError(
          error?.message || 'Unable to validate cart before proceeding. Please try again.',
        )
        return
      } finally {
        setSummaryLoading(false)
      }
      return
    }

    setSubmitting(true)
    try {
      const order = await createOrder({
        items: items.map((item) => ({
          productId: item.id,
          quantity: item.quantity,
          selectedSize: item.selectedSize ?? '',
          selectedColor: item.selectedColor ?? '',
        })),
        shippingAddress: shippingAddressFromForm(),
        paymentMethod: 'cod',
        requestId,
      })
      if (!order?._id) {
        throw new Error('The order was not saved. Please try again.')
      }
      setOrderCompleted(true)
      // Clear only after MongoDB has actually saved the order.
      await clearCart()
      toast({
        type: 'success',
        title: 'Order placed',
        message: `Order ${order.orderNumber ?? order._id.slice(-6).toUpperCase()} confirmed.`,
      })
      navigate(`/orders/${order._id}`, {
        replace: true,
        state: { orderPlaced: true },
      })
    } catch (error) {
      if (Array.isArray(error?.errors)) {
        const mapped = {}
        for (const detail of error.errors) {
          if (detail?.field) mapped[detail.field.split('.').pop()] = detail.message
        }
        setFieldErrors((prev) => ({ ...prev, ...mapped }))
      }
      setFormError(error?.message || 'Unable to place your order. Please try again.')
      // Require a fresh server validation before another order attempt; keep
      // the summary on screen so the shopper can review what changed.
      setCheckoutValidated(false)
      setSummaryError(error?.message || 'Cart validation needs to be refreshed.')
    } finally {
      setSubmitting(false)
    }
  }

  const fieldProps = (field) => ({
    value: form[field],
    onChange: setField(field),
    'aria-invalid': Boolean(fieldErrors[field]),
    'aria-describedby': fieldErrors[field] ? `${field}-error` : undefined,
    className: cn(fieldBase, 'pl-10 pr-3', fieldErrors[field] ? fieldError : fieldIdle),
  })

  return (
    <div className="bg-canvas">
      <Container className="py-10 sm:py-14 lg:py-16">
        <SectionHeading
          eyebrow="Checkout"
          title="Place Your Order"
          description="Cash on delivery — pay only when your order arrives."
        />

        {/* Checkout progress */}
        <ol className="mt-8 flex flex-wrap items-center gap-3 text-[0.68rem] font-semibold uppercase tracking-[0.14em]">
          <li
            className={cn(
              'inline-flex items-center gap-2 rounded-full border px-4 py-2 transition-colors',
              !checkoutValidated
                ? 'border-ink bg-ink text-cream'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800',
            )}
            aria-current={!checkoutValidated ? 'step' : undefined}
          >
            {checkoutValidated ? (
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <span aria-hidden="true">1</span>
            )}
            Delivery details
          </li>
          <li aria-hidden="true" className="h-px w-6 bg-line-strong" />
          <li
            className={cn(
              'inline-flex items-center gap-2 rounded-full border px-4 py-2 transition-colors',
              checkoutValidated
                ? 'border-ink bg-ink text-cream'
                : 'border-line bg-paper text-muted',
            )}
            aria-current={checkoutValidated ? 'step' : undefined}
          >
            <span aria-hidden="true">2</span>
            Review &amp; place order
          </li>
        </ol>

        {formError ? (
          <div className="mt-8">
            <ErrorMessage title="Order could not be placed" message={formError} />
          </div>
        ) : null}

        {summaryError && !orderSummary ? (
          <div className="mt-8">
            <div className="flex flex-col items-start gap-3">
              <ErrorMessage
                title="Cart validation problem"
                message={summaryError}
              />
              <Button type="button" variant="secondary" onClick={fetchSummary}>
                Retry validation
              </Button>
            </div>
          </div>
        ) : null}

        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
          <form
            onSubmit={handleSubmit}
            noValidate
            className="rounded-[1.75rem] border border-line bg-paper p-6 shadow-card sm:p-8"
          >
            <div className="flex items-center gap-3 border-b border-line pb-5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-bronze/20 bg-bronze-soft/70 text-bronze-dark">
                <MapPin className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display text-2xl tracking-tight text-ink">Delivery Details</h2>
                <p className="mt-0.5 text-xs text-muted">
                  Where should we deliver your order?
                </p>
              </div>
            </div>

            <div className="mt-6 space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="checkout-name" className={labelClass}>
                    Full name
                  </label>
                  <div className="relative">
                    <User className={iconClass} aria-hidden="true" />
                    <input
                      id="checkout-name"
                      type="text"
                      autoComplete="name"
                      placeholder="Your full name"
                      {...fieldProps('name')}
                    />
                  </div>
                  {fieldErrors.name ? (
                    <p id="name-error" className="mt-1.5 text-xs text-red-600">
                      {fieldErrors.name}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label htmlFor="checkout-email" className={labelClass}>
                    Email address
                  </label>
                  <div className="relative">
                    <Mail className={iconClass} aria-hidden="true" />
                    <input
                      id="checkout-email"
                      type="email"
                      autoComplete="email"
                      inputMode="email"
                      placeholder="you@example.com"
                      {...fieldProps('email')}
                    />
                  </div>
                  {fieldErrors.email ? (
                    <p id="email-error" className="mt-1.5 text-xs text-red-600">
                      {fieldErrors.email}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="checkout-phone" className={labelClass}>
                    Phone number
                  </label>
                  <div className="relative">
                    <Phone className={iconClass} aria-hidden="true" />
                    <input
                      id="checkout-phone"
                      type="tel"
                      autoComplete="tel"
                      inputMode="tel"
                      placeholder="98XXXXXXXX"
                      {...fieldProps('phone')}
                    />
                  </div>
                  {fieldErrors.phone ? (
                    <p id="phone-error" className="mt-1.5 text-xs text-red-600">
                      {fieldErrors.phone}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label htmlFor="checkout-alt-phone" className={labelClass}>
                    Alternative phone{' '}
                    <span className="font-normal normal-case tracking-normal text-muted">
                      (optional)
                    </span>
                  </label>
                  <div className="relative">
                    <Phone className={iconClass} aria-hidden="true" />
                    <input
                      id="checkout-alt-phone"
                      type="tel"
                      autoComplete="tel-national"
                      inputMode="tel"
                      placeholder="Second contact number"
                      {...fieldProps('altPhone')}
                    />
                  </div>
                  {fieldErrors.altPhone ? (
                    <p id="altPhone-error" className="mt-1.5 text-xs text-red-600">
                      {fieldErrors.altPhone}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="checkout-province" className={labelClass}>
                    Province
                  </label>
                  <div className="relative">
                    <MapPin className={iconClass} aria-hidden="true" />
                    <input
                      id="checkout-province"
                      type="text"
                      autoComplete="address-level1"
                      placeholder="Bagmati"
                      {...fieldProps('province')}
                    />
                  </div>
                  {fieldErrors.province ? (
                    <p id="province-error" className="mt-1.5 text-xs text-red-600">
                      {fieldErrors.province}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label htmlFor="checkout-district" className={labelClass}>
                    District
                  </label>
                  <div className="relative">
                    <MapPin className={iconClass} aria-hidden="true" />
                    <input
                      id="checkout-district"
                      type="text"
                      autoComplete="address-level1"
                      placeholder="Kathmandu"
                      {...fieldProps('district')}
                    />
                  </div>
                  {fieldErrors.district ? (
                    <p id="district-error" className="mt-1.5 text-xs text-red-600">
                      {fieldErrors.district}
                    </p>
                  ) : null}
                </div>
              </div>

              <div>
                <label htmlFor="checkout-address" className={labelClass}>
                  Full delivery address
                </label>
                <div className="relative">
                  <MapPin className={iconClass} aria-hidden="true" />
                  <input
                    id="checkout-address"
                    type="text"
                    autoComplete="street-address"
                    placeholder="House / street / area, ward"
                    {...fieldProps('address')}
                  />
                </div>
                {fieldErrors.address ? (
                  <p id="address-error" className="mt-1.5 text-xs text-red-600">
                    {fieldErrors.address}
                  </p>
                ) : null}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="checkout-city" className={labelClass}>
                    City / Municipality
                  </label>
                  <div className="relative">
                    <MapPin className={iconClass} aria-hidden="true" />
                    <input
                      id="checkout-city"
                      type="text"
                      autoComplete="address-level2"
                      placeholder="Kathmandu"
                      {...fieldProps('city')}
                    />
                  </div>
                  {fieldErrors.city ? (
                    <p id="city-error" className="mt-1.5 text-xs text-red-600">
                      {fieldErrors.city}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label htmlFor="checkout-country" className={labelClass}>
                    Country
                  </label>
                  <div className="relative">
                    <Globe className={iconClass} aria-hidden="true" />
                    <input
                      id="checkout-country"
                      type="text"
                      autoComplete="country-name"
                      placeholder="Nepal"
                      {...fieldProps('country')}
                    />
                  </div>
                  {fieldErrors.country ? (
                    <p id="country-error" className="mt-1.5 text-xs text-red-600">
                      {fieldErrors.country}
                    </p>
                  ) : null}
                </div>
              </div>

              <div>
                <label htmlFor="checkout-landmark" className={labelClass}>
                  Landmark{' '}
                  <span className="font-normal normal-case tracking-normal text-muted">
                    (optional)
                  </span>
                </label>
                <div className="relative">
                  <MapPin className={iconClass} aria-hidden="true" />
                  <input
                    id="checkout-landmark"
                    type="text"
                    placeholder="Nearby temple, school, chowk or shop"
                    {...fieldProps('landmark')}
                  />
                </div>
                {fieldErrors.landmark ? (
                  <p id="landmark-error" className="mt-1.5 text-xs text-red-600">
                    {fieldErrors.landmark}
                  </p>
                ) : null}
              </div>

              <div>
                <label htmlFor="checkout-instructions" className={labelClass}>
                  Additional delivery instructions{' '}
                  <span className="font-normal normal-case tracking-normal text-muted">
                    (optional)
                  </span>
                </label>
                <div className="relative">
                  <MessageSquare
                    className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-muted"
                    aria-hidden="true"
                  />
                  <textarea
                    id="checkout-instructions"
                    rows={3}
                    maxLength={500}
                    placeholder="Preferred delivery time, gate code, extra directions…"
                    {...fieldProps('instructions')}
                    className={cn(
                      fieldBase,
                      'h-auto resize-y py-3 pl-10 pr-3',
                      fieldErrors.instructions ? fieldError : fieldIdle,
                    )}
                  />
                </div>
                <div className="mt-1 flex items-center justify-between gap-2">
                  {fieldErrors.instructions ? (
                    <p id="instructions-error" className="text-xs text-red-600">
                      {fieldErrors.instructions}
                    </p>
                  ) : (
                    <span />
                  )}
                  <span className="text-xs text-muted">{form.instructions.length}/500</span>
                </div>
              </div>
            </div>

            <div className="mt-8 border-t border-line pt-6">
              <p className={labelClass}>Payment method</p>
              <label className="flex cursor-default items-start gap-3 rounded-2xl border border-bronze/30 bg-bronze-soft/35 px-4 py-3.5 text-sm">
                <input
                  type="radio"
                  name="paymentMethod"
                  value="cod"
                  checked
                  readOnly
                  className="mt-0.5 h-4 w-4 accent-bronze"
                />
                <span>
                  <span className="block font-semibold text-ink">Cash on Delivery (COD)</span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-ink/70">
                    Please keep {formatPrice(orderSummary?.total ?? total, 'NPR')} ready when your
                    order arrives. Online payment options will be added in a future update.
                  </span>
                </span>
              </label>
              <div className="mt-4 rounded-2xl border border-dashed border-line-strong bg-cream/50 p-4">
                <p className="mb-3 text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-muted">
                  Coming soon
                </p>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled
                    className="flex cursor-not-allowed flex-col items-center gap-1.5 rounded-xl border border-line-strong bg-paper px-3.5 py-2.5 text-xs text-ink/45 transition-colors hover:border-line-strong"
                    title="eSewa coming soon"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-canvas text-[0.65rem] font-bold text-muted">
                      E
                    </span>
                    <span>eSewa</span>
                  </button>
                  <button
                    type="button"
                    disabled
                    className="flex cursor-not-allowed flex-col items-center gap-1.5 rounded-xl border border-line-strong bg-paper px-3.5 py-2.5 text-xs text-ink/45 transition-colors hover:border-line-strong"
                    title="Khalti coming soon"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-canvas text-[0.65rem] font-bold text-muted">
                      K
                    </span>
                    <span>Khalti</span>
                  </button>
                </div>
              </div>
            </div>

            <Button
              type="submit"
              size="lg"
              fullWidth
              disabled={submitting || summaryLoading || !orderSummary}
              className="mt-7"
              aria-busy={submitting || summaryLoading}
            >
              {submitting || summaryLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  {submitting ? 'Placing order…' : 'Validating cart…'}
                </>
              ) : checkoutValidated ? (
                <>Place Order — {formatPrice(orderSummary?.total ?? total, 'NPR')}</>
              ) : (
                <>Review Order — {formatPrice(orderSummary?.total ?? total, 'NPR')}</>
              )}
            </Button>
            <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[0.68rem] text-muted">
              <ShieldCheck className="h-3.5 w-3.5 text-bronze-dark" aria-hidden="true" />
              Your cart is validated on the server before the order is placed.
            </p>
          </form>

          <aside className="h-fit rounded-[1.75rem] border border-line bg-paper p-6 shadow-card lg:sticky lg:top-28">
            <h2 className="flex items-center gap-2.5 font-display text-2xl tracking-tight text-ink">
              <ShoppingBag className="h-5 w-5 text-bronze-dark" aria-hidden="true" />
              Order Summary
            </h2>

            {summaryLoading ? (
              <div className="mt-6 flex items-center justify-center py-10 text-muted">
                <LoadingSpinner size="sm" label="Validating cart…" />
              </div>
            ) : orderSummary ? (
              <>
                <ul className="mt-5 space-y-4">
                  {orderSummary.items.map((item) => (
                    <li
                      key={`${item.productId}|${item.selectedSize ?? ''}|${item.selectedColor ?? ''}`}
                      className="flex items-center gap-3"
                    >
                      {item.image ? (
                        <img
                          src={item.image}
                          alt=""
                          className="h-14 w-12 shrink-0 rounded-xl border border-line object-cover"
                          loading="lazy"
                        />
                      ) : (
                        <span className="flex h-14 w-12 shrink-0 items-center justify-center rounded-xl bg-canvas text-[0.58rem] text-muted">
                          No image
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-ink">{item.name}</p>
                        {(item.selectedSize || item.selectedColor) && (
                          <p className="mt-0.5 text-[0.62rem] uppercase tracking-[0.1em] text-muted">
                            {item.selectedSize ? `Size: ${item.selectedSize}` : null}
                            {item.selectedSize && item.selectedColor ? ' · ' : null}
                            {item.selectedColor ? `Colour: ${item.selectedColor}` : null}
                          </p>
                        )}
                        <p className="mt-0.5 text-xs text-muted">
                          Qty {item.quantity} × {formatPrice(item.price, 'NPR')}
                        </p>
                      </div>
                      <p className="text-sm font-semibold text-ink">
                        {formatPrice(item.subtotal, 'NPR')}
                      </p>
                    </li>
                  ))}
                </ul>
                <dl className="mt-5 space-y-3 border-t border-line pt-4 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-muted">Subtotal</dt>
                    <dd className="font-medium text-ink">
                      {formatPrice(orderSummary.subtotal, 'NPR')}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted">Delivery</dt>
                    <dd className="font-medium text-ink">
                      {orderSummary.shippingFee === 0
                        ? 'Free'
                        : formatPrice(orderSummary.shippingFee, 'NPR')}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted">Discount</dt>
                    <dd className="font-medium text-ink">
                      {Number(orderSummary.discount) > 0
                        ? `− ${formatPrice(orderSummary.discount, 'NPR')}`
                        : '—'}
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between border-t border-line pt-4">
                    <dt className="font-display text-lg font-semibold text-ink">Grand Total</dt>
                    <dd className="font-display text-xl font-semibold text-ink">
                      {formatPrice(orderSummary.total, 'NPR')}
                    </dd>
                  </div>
                </dl>
                {checkoutValidated ? (
                  <p className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-3 text-xs leading-relaxed text-emerald-800">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      Your cart and delivery details are verified. Click{' '}
                      <span className="font-semibold">Place Order</span> to confirm your order.
                    </span>
                  </p>
                ) : (
                  <p className="mt-4 rounded-xl border border-line bg-cream/60 px-3.5 py-3 text-xs leading-relaxed text-muted">
                    Click <span className="font-semibold text-ink">Review Order</span> to verify
                    stock and prices before placing your order.
                  </p>
                )}
                {orderSummary.amountToFreeShipping > 0 ? (
                  <p className="mt-4 flex items-start gap-2 rounded-xl bg-bronze-soft/70 px-3.5 py-3 text-xs leading-relaxed text-ink/80">
                    <Truck className="mt-0.5 h-4 w-4 shrink-0 text-bronze-dark" aria-hidden="true" />
                    Add {formatPrice(orderSummary.amountToFreeShipping, 'NPR')} more to get free
                    delivery.
                  </p>
                ) : (
                  <p className="mt-4 flex items-start gap-2 rounded-xl bg-emerald-50/70 px-3.5 py-3 text-xs leading-relaxed text-emerald-800">
                    <Truck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    Your order qualifies for free delivery.
                  </p>
                )}
                <p className="mt-4 text-xs leading-relaxed text-muted">
                  Orders over {formatPrice(FREE_SHIPPING_THRESHOLD, 'NPR')} get free delivery.
                  Delivery in 2–4 business days within the Kathmandu Valley.
                </p>
                <Link
                  to="/cart"
                  className="mt-3 inline-block text-sm font-semibold text-bronze-dark underline-offset-4 hover:underline"
                >
                  Edit cart
                </Link>
              </>
            ) : (
              <div className="mt-5 text-sm text-muted">Loading order summary…</div>
            )}
          </aside>
        </div>
      </Container>
    </div>
  )
}
