import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Heart, LogOut, Package, ShieldCheck, User } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import Container from '../components/ui/Container'
import SectionHeading from '../components/ui/SectionHeading'
import Button from '../components/ui/Button'
import ErrorMessage from '../components/ui/ErrorMessage'
import SuccessMessage from '../components/ui/SuccessMessage'
import { cn } from '../lib/cn'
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
    'flex items-center gap-2.5 rounded-xl px-4 py-2.5 text-sm font-medium transition-colors'

  return (
    <Container className="py-12 sm:py-16">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <aside className="lg:col-span-3">
          <div className="rounded-xl border border-line bg-paper p-4">
            <div className="flex items-center gap-3 border-b border-line px-2 pb-4">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-ink text-white">
                <User className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink">{user?.name}</p>
                <p className="truncate text-xs text-muted">{user?.email}</p>
                {user?.role === 'admin' ? (
                  <p className="mt-0.5 text-[0.65rem] font-semibold uppercase tracking-wider text-bronze-dark">
                    Administrator
                  </p>
                ) : null}
              </div>
            </div>
            <nav aria-label="Account" className="mt-3 space-y-1">
              <span className={cn(menuLink, 'bg-ink text-white')} aria-current="page">
                <User className="h-4 w-4" aria-hidden="true" /> Profile
              </span>
              <Link to="/orders" className={cn(menuLink, 'text-ink/70 hover:bg-ink/5 hover:text-ink')}>
                <Package className="h-4 w-4" aria-hidden="true" /> My Orders
              </Link>
              <Link to="/wishlist" className={cn(menuLink, 'text-ink/70 hover:bg-ink/5 hover:text-ink')}>
                <Heart className="h-4 w-4" aria-hidden="true" /> Wishlist
                {wishlistItems.length > 0 ? (
                  <span className="ml-auto rounded-full bg-bronze px-2 py-0.5 text-[0.65rem] font-bold text-white">
                    {wishlistItems.length}
                  </span>
                ) : null}
              </Link>
              {user?.role === 'admin' ? (
                <Link to="/admin" className={cn(menuLink, 'text-ink/70 hover:bg-ink/5 hover:text-ink')}>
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
          <div className="rounded-xl border border-line bg-paper shadow-sm">
            <div className="border-b border-line px-6 py-5">
              <SectionHeading
                eyebrow="Profile"
                title="Personal Information"
                description="Update your account details. Changes are saved to your account on the server."
                as="h2"
              />
            </div>

            <form onSubmit={handleSave} className="px-6 py-8" noValidate>
              {saved ? (
                <SuccessMessage className="mb-6" title="Profile updated" message="Your details have been saved." />
              ) : null}
              {formError ? (
                <ErrorMessage className="mb-6" title="Could not save changes" message={formError} />
              ) : null}

              <div className="grid gap-6 sm:grid-cols-2">
                <div>
                  <label htmlFor="account-name" className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-ink/70">
                    Full name
                  </label>
                  {editing ? (
                    <input
                      id="account-name"
                      type="text"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      className="h-11 w-full rounded-xl border border-line bg-paper px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-bronze/25"
                    />
                  ) : (
                    <p className="py-2.5 text-sm text-ink">{user?.name || 'Not provided'}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="account-email" className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-ink/70">
                    Email address
                  </label>
                  {editing ? (
                    <input
                      id="account-email"
                      type="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      className="h-11 w-full rounded-xl border border-line bg-paper px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-bronze/25"
                    />
                  ) : (
                    <p className="py-2.5 text-sm text-ink">{user?.email || 'Not provided'}</p>
                  )}
                </div>

                <div>
                  <span className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-ink/70">
                    Member since
                  </span>
                  <p className="py-2.5 text-sm text-ink">{formatMemberSince(user?.createdAt)}</p>
                </div>

                <div>
                  <span className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-ink/70">
                    Account type
                  </span>
                  <p className="py-2.5 text-sm capitalize text-ink">{user?.role ?? 'customer'}</p>
                </div>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                {editing ? (
                  <>
                    <Button type="submit" size="sm" disabled={saving}>
                      {saving ? 'Saving…' : 'Save Changes'}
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
              className="rounded-xl border border-line bg-paper p-6 transition-colors hover:border-bronze/60"
            >
              <Package className="h-6 w-6 text-bronze" aria-hidden="true" />
              <h2 className="mt-3 font-display text-lg text-ink">My Orders</h2>
              <p className="mt-1 text-sm text-muted">Track deliveries and review past purchases.</p>
            </Link>
            <Link
              to="/wishlist"
              className="rounded-xl border border-line bg-paper p-6 transition-colors hover:border-bronze/60"
            >
              <Heart className="h-6 w-6 text-bronze" aria-hidden="true" />
              <h2 className="mt-3 font-display text-lg text-ink">Wishlist</h2>
              <p className="mt-1 text-sm text-muted">
                {wishlistItems.length > 0
                  ? `${wishlistItems.length} saved ${wishlistItems.length === 1 ? 'item' : 'items'} waiting for you.`
                  : 'Save products you love and revisit them here.'}
              </p>
            </Link>
          </div>
        </div>
      </div>
    </Container>
  )
}
