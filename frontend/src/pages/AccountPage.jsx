import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Heart, Loader2, LogOut, Package, ShieldCheck, User } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import Container from '../components/ui/Container'
import SectionHeading from '../components/ui/SectionHeading'
import Button from '../components/ui/Button'
import ErrorMessage from '../components/ui/ErrorMessage'
import SuccessMessage from '../components/ui/SuccessMessage'
import { cn } from '../lib/cn'
import { fieldBase, fieldIdle } from '../lib/formStyles'
import api from '../lib/api'
import { useWishlist } from '../context/WishlistContext'

function formatMemberSince(value) {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

function initials(name = '') {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join('') || 'A'
  )
}

const labelClass =
  'mb-1.5 block text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-ink/55'

export default function AccountPage() {
  const { user, logout, refresh } = useAuth()
  const { items: wishlistItems } = useWishlist()
  const navigate = useNavigate()

  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(user?.name ?? '')
  const [email, setEmail] = useState(user?.email ?? '')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [saved, setSaved] = useState(false)

  const handleLogout = async () => {
    await logout()
    navigate('/login', { replace: true })
  }

  const handleSave = async (event) => {
    event.preventDefault()
    setFormError('')
    setSaved(false)
    if (name.trim().length < 2) {
      setFormError('Full name must be at least 2 characters.')
      return
    }
    setSaving(true)
    try {
      await api.patch('/auth/me', { name: name.trim(), email: email.trim().toLowerCase() })
      await refresh()
      setEditing(false)
      setSaved(true)
    } catch (error) {
      setFormError(
        error?.response?.data?.message ||
          'Unable to update your profile. Please check your details and try again.',
      )
    } finally {
      setSaving(false)
    }
  }

  const menuLink =
    'flex items-center gap-2.5 rounded-full px-4 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze/50'

  return (
    <div className="bg-canvas">
      <Container className="py-10 sm:py-14 lg:py-16">
        <SectionHeading
          eyebrow="My Account"
          title={`Welcome back${user?.name ? `, ${user.name.split(' ')[0]}` : ''}`}
          description="Manage your personal details, orders and saved pieces."
        />

        <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <aside className="lg:col-span-3">
            <div className="rounded-[1.75rem] border border-line bg-paper p-5 shadow-soft lg:sticky lg:top-28">
              <div className="flex items-center gap-3.5 border-b border-line px-1 pb-5">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-ink text-sm font-semibold text-cream">
                  {initials(user?.name)}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">{user?.name}</p>
                  <p className="truncate text-xs text-muted">{user?.email}</p>
                  {user?.role === 'admin' ? (
                    <p className="mt-0.5 text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-bronze-dark">
                      Administrator
                    </p>
                  ) : null}
                </div>
              </div>
              <nav aria-label="Account" className="mt-4 space-y-1">
                <span
                  className={cn(menuLink, 'bg-ink text-cream shadow-[0_10px_20px_-14px_rgba(22,19,15,0.9)]')}
                  aria-current="page"
                >
                  <User className="h-4 w-4" aria-hidden="true" /> Profile
                </span>
                <Link
                  to="/orders"
                  className={cn(menuLink, 'text-ink/70 hover:bg-ink/[0.045] hover:text-ink')}
                >
                  <Package className="h-4 w-4" aria-hidden="true" /> My Orders
                </Link>
                <Link
                  to="/wishlist"
                  className={cn(menuLink, 'text-ink/70 hover:bg-ink/[0.045] hover:text-ink')}
                >
                  <Heart className="h-4 w-4" aria-hidden="true" /> Wishlist
                  {wishlistItems.length > 0 ? (
                    <span className="ml-auto rounded-full bg-bronze px-2 py-0.5 text-[0.65rem] font-bold text-white">
                      {wishlistItems.length}
                    </span>
                  ) : null}
                </Link>
                {user?.role === 'admin' ? (
                  <Link
                    to="/admin"
                    className={cn(menuLink, 'text-ink/70 hover:bg-ink/[0.045] hover:text-ink')}
                  >
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" /> Admin Panel
                  </Link>
                ) : null}
                <button
                  type="button"
                  onClick={handleLogout}
                  className={cn(menuLink, 'w-full text-left text-red-600 hover:bg-red-50')}
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" /> Sign out
                </button>
              </nav>
            </div>
          </aside>

          <div className="lg:col-span-9">
            <div className="overflow-hidden rounded-[1.75rem] border border-line bg-paper shadow-card">
              <div className="border-b border-line bg-cream/50 px-6 py-6 sm:px-8">
                <SectionHeading
                  eyebrow="Profile"
                  title="Personal Information"
                  description="Update your account details. Changes are saved to your account on the server."
                  as="h2"
                  className="[&>h2]:text-2xl sm:[&>h2]:text-3xl"
                />
              </div>

              <form onSubmit={handleSave} className="px-6 py-8 sm:px-8" noValidate>
                {saved ? (
                  <SuccessMessage
                    className="mb-6"
                    title="Profile updated"
                    message="Your details have been saved."
                  />
                ) : null}
                {formError ? (
                  <ErrorMessage className="mb-6" title="Could not save changes" message={formError} />
                ) : null}

                <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
                  <div>
                    <label htmlFor="account-name" className={labelClass}>
                      Full name
                    </label>
                    {editing ? (
                      <input
                        id="account-name"
                        type="text"
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        className={cn(fieldBase, fieldIdle)}
                      />
                    ) : (
                      <p className="border-b border-line/70 py-2.5 text-sm font-medium text-ink">
                        {user?.name || 'Not provided'}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="account-email" className={labelClass}>
                      Email address
                    </label>
                    {editing ? (
                      <input
                        id="account-email"
                        type="email"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        className={cn(fieldBase, fieldIdle)}
                      />
                    ) : (
                      <p className="border-b border-line/70 py-2.5 text-sm font-medium text-ink">
                        {user?.email || 'Not provided'}
                      </p>
                    )}
                  </div>

                  <div>
                    <span className={labelClass}>Member since</span>
                    <p className="border-b border-line/70 py-2.5 text-sm font-medium text-ink">
                      {formatMemberSince(user?.createdAt)}
                    </p>
                  </div>

                  <div>
                    <span className={labelClass}>Account type</span>
                    <p className="border-b border-line/70 py-2.5 text-sm font-medium capitalize text-ink">
                      {user?.role ?? 'customer'}
                    </p>
                  </div>
                </div>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  {editing ? (
                    <>
                      <Button type="submit" size="sm" disabled={saving}>
                        {saving ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                            Saving…
                          </>
                        ) : (
                          'Save Changes'
                        )}
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setEditing(false)
                          setName(user?.name ?? '')
                          setEmail(user?.email ?? '')
                          setFormError('')
                        }}
                      >
                        Cancel
                      </Button>
                    </>
                  ) : (
                    <Button type="button" variant="secondary" size="sm" onClick={() => setEditing(true)}>
                      Edit Profile
                    </Button>
                  )}
                </div>
              </form>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <Link
                to="/orders"
                className="group relative overflow-hidden rounded-[1.75rem] border border-line bg-paper p-6 shadow-soft transition-all duration-300 hover:-translate-y-0.5 hover:border-bronze/45 hover:shadow-card"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-bronze/20 bg-bronze-soft/70 text-bronze-dark">
                  <Package className="h-5 w-5" aria-hidden="true" />
                </span>
                <h2 className="mt-4 font-display text-xl text-ink">My Orders</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">
                  Track deliveries and review past purchases.
                </p>
              </Link>
              <Link
                to="/wishlist"
                className="group relative overflow-hidden rounded-[1.75rem] border border-line bg-paper p-6 shadow-soft transition-all duration-300 hover:-translate-y-0.5 hover:border-bronze/45 hover:shadow-card"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-bronze/20 bg-bronze-soft/70 text-bronze-dark">
                  <Heart className="h-5 w-5" aria-hidden="true" />
                </span>
                <h2 className="mt-4 font-display text-xl text-ink">Wishlist</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">
                  {wishlistItems.length > 0
                    ? `${wishlistItems.length} saved ${wishlistItems.length === 1 ? 'item' : 'items'} waiting for you.`
                    : 'Save products you love and revisit them here.'}
                </p>
              </Link>
            </div>
          </div>
        </div>
      </Container>
    </div>
  )
}
