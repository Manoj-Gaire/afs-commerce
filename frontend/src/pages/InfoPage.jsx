import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CheckCircle2, Loader2, Mail, MapPin } from 'lucide-react'
import Container from '../components/ui/Container'
import SectionHeading from '../components/ui/SectionHeading'
import Button from '../components/ui/Button'
import ErrorMessage from '../components/ui/ErrorMessage'
import { cn } from '../lib/cn'
import { emailPattern, fieldBase, fieldIdle } from '../lib/formStyles'
import { sendContactMessage } from '../services/siteService'

const SUPPORT_EMAIL = 'support@afscommerce.com.np'

const labelClass =
  'mb-1.5 block text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-ink/60'

const CONTENT = {
  about: {
    eyebrow: 'About AFS-Commerce',
    title: 'Considered essentials for modern living',
    paragraphs: [
      'AFS-Commerce brings together quality, restraint, and design made to last. We curate fashion, footwear, watches, electronics, and lifestyle essentials for customers across Nepal — choosing fewer, better pieces over fast-moving trends.',
      'Every product in our catalogue is reviewed for materials, construction, and value before it is listed. Prices are shown transparently in NPR, stock is tracked in real time, and orders are fulfilled with cash on delivery so you only pay when your purchase arrives.',
      'We are a small Kathmandu-based team, and we would rather earn your trust slowly than sell you something you do not need. If anything about an order is not right, contact our support team and we will make it right.',
    ],
  },
  contact: {
    eyebrow: 'Customer Support',
    title: 'Contact us',
    paragraphs: [
      'Questions about an order, a product, sizing, or delivery? Reach out through the form below or email us directly — we reply within one business day.',
      `Email: ${SUPPORT_EMAIL} · Support hours: Sunday–Friday, 10am–6pm (NPT) · Location: Kathmandu, Nepal.`,
    ],
  },
  shipping: {
    eyebrow: 'Delivery',
    title: 'Shipping Information',
    paragraphs: [
      'Orders are delivered within 2–4 business days inside the Kathmandu Valley and 3–7 business days elsewhere in Nepal, depending on your location.',
      'Delivery is free on orders over NPR 5,000. A flat NPR 150 delivery fee applies to smaller orders. You will see the exact delivery charge at checkout before you place your order — there are no surprises.',
      'We currently offer Cash on Delivery (COD) across Nepal. Please keep the order total ready when your parcel arrives, and check your items with the delivery rider before paying.',
    ],
  },
  returns: {
    eyebrow: 'Returns & Exchanges',
    title: 'Return Policy',
    paragraphs: [
      'If something is not right, you may return an unused item within 7 days of delivery for a refund or exchange. Items must be in their original condition with tags attached.',
      'For health and hygiene reasons, opened beauty products cannot be returned unless they arrived damaged or defective. Watches and electronics are covered by a 7-day replacement policy for manufacturing defects.',
      `To start a return, email ${SUPPORT_EMAIL} with your order details. We will arrange the return and process your refund or exchange once the item is received.`,
    ],
  },
  privacy: {
    eyebrow: 'Your Data',
    title: 'Privacy Policy',
    paragraphs: [
      'We collect only the information needed to run your account and deliver your orders: your name, email address, delivery address, and phone number. Passwords are stored hashed and are never visible to us or to anyone else.',
      'Your details are never sold. We use your email address to send order updates and, if you subscribe, our newsletter — you can unsubscribe at any time.',
      'Account sessions use a secure, httpOnly cookie. If you believe your account has been accessed without permission, sign out from your account page and contact support immediately.',
    ],
  },
  terms: {
    eyebrow: 'Store Terms',
    title: 'Terms & Conditions',
    paragraphs: [
      'By creating an account and placing orders with AFS-Commerce you agree to these terms. Product prices are listed in NPR and may change without notice; the price confirmed at checkout is the price you pay.',
      'Stock is tracked live. If an item becomes unavailable after you order, we will contact you to offer a substitute, a delayed shipment, or a full refund of that item.',
      'Please check your delivery details carefully at checkout. AFS-Commerce is not responsible for delays caused by incorrect addresses or unreachable phone numbers. Misuse of accounts or fraudulent orders may result in suspension.',
    ],
  },
}

export default function InfoPage({ page }) {
  const content = CONTENT[page]
  const [form, setForm] = useState({ name: '', email: '', message: '' })
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const [sending, setSending] = useState(false)

  if (!content) return null

  const handleContactSubmit = async (event) => {
    event.preventDefault()
    if (!form.name.trim()) {
      setError('Please enter your name.')
      return
    }
    if (!emailPattern.test(form.email.trim())) {
      setError('Please enter a valid email address.')
      return
    }
    if (form.message.trim().length < 10) {
      setError('Please write a short message (at least 10 characters).')
      return
    }
    setError('')
    setSending(true)
    try {
      await sendContactMessage({
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        message: form.message.trim(),
      })
      setSent(true)
    } catch (sendError) {
      setError(sendError?.message || 'Unable to send your message. Please try again.')
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="bg-canvas">
      <Container className="max-w-4xl py-12 sm:py-16 lg:py-20">
        <SectionHeading eyebrow={content.eyebrow} title={content.title} />

        <div className="mt-10 rounded-[2rem] border border-line bg-paper p-6 shadow-card sm:p-10">
          <div className="space-y-5">
            {content.paragraphs.map((paragraph, index) => (
              <p
                key={paragraph.slice(0, 48)}
                className={cn(
                  'leading-relaxed text-ink/75',
                  index === 0 ? 'text-lg text-ink/85 sm:text-xl' : 'text-[0.95rem]',
                )}
              >
                {paragraph}
              </p>
            ))}
          </div>

          {page === 'contact' ? (
            <div className="mt-10 border-t border-line pt-8">
              <div className="mb-6 flex flex-wrap gap-x-6 gap-y-2.5 text-sm text-ink/80">
                <p className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-bronze-dark" aria-hidden="true" />
                  <a
                    href={`mailto:${SUPPORT_EMAIL}`}
                    className="font-medium underline-offset-4 transition-colors hover:text-bronze-dark hover:underline"
                  >
                    {SUPPORT_EMAIL}
                  </a>
                </p>
                <p className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-bronze-dark" aria-hidden="true" />
                  Kathmandu, Nepal
                </p>
              </div>

              {sent ? (
                <div
                  className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm leading-relaxed text-emerald-800"
                  role="status"
                >
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>
                    Thank you — your message has been sent. We reply within one business day, or
                    sooner at {SUPPORT_EMAIL}.
                  </span>
                </div>
              ) : (
                <form onSubmit={handleContactSubmit} noValidate className="space-y-5">
                  {error ? (
                    <ErrorMessage title="Message not sent" message={error} />
                  ) : null}
                  <div className="grid gap-5 sm:grid-cols-2">
                    <div>
                      <label htmlFor="contact-name" className={labelClass}>
                        Your name
                      </label>
                      <input
                        id="contact-name"
                        type="text"
                        value={form.name}
                        onChange={(event) =>
                          setForm((prev) => ({ ...prev, name: event.target.value }))
                        }
                        className={cn(fieldBase, fieldIdle)}
                        placeholder="Full name"
                      />
                    </div>
                    <div>
                      <label htmlFor="contact-email" className={labelClass}>
                        Email address
                      </label>
                      <input
                        id="contact-email"
                        type="email"
                        value={form.email}
                        onChange={(event) =>
                          setForm((prev) => ({ ...prev, email: event.target.value }))
                        }
                        className={cn(fieldBase, fieldIdle)}
                        placeholder="you@example.com"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="contact-message" className={labelClass}>
                      Message
                    </label>
                    <textarea
                      id="contact-message"
                      rows={5}
                      value={form.message}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, message: event.target.value }))
                      }
                      className={cn(fieldBase, fieldIdle, 'h-auto resize-y py-3')}
                      placeholder="How can we help?"
                    />
                  </div>
                  <Button type="submit" size="lg" disabled={sending} aria-busy={sending}>
                    {sending ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        Sending…
                      </>
                    ) : (
                      <>
                        Send Message <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </>
                    )}
                  </Button>
                </form>
              )}
            </div>
          ) : null}
        </div>

        <div className="mt-10">
          <Button as={Link} to="/shop" variant="secondary">
            Continue Shopping <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </Container>
    </div>
  )
}
