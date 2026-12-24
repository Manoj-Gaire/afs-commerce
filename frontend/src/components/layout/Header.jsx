import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  ChevronDown,
  Heart,
  LogOut,
  Menu,
  Package,
  Search,
  ShieldCheck,
  ShoppingBag,
  User,
  X,
} from 'lucide-react'
import { cn } from '../../lib/cn'
import Container from '../ui/Container'
import SearchBar from '../ui/SearchBar'
import Button from '../ui/Button'
import Logo from './Logo'
import Navbar from './Navbar'
import { useCart } from '../../context/CartContext'
import { useWishlist } from '../../context/WishlistContext'
import { useAuth } from '../../context/AuthContext'

const iconButton =
  'relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-transparent text-ink/75 transition-all duration-200 hover:border-line hover:bg-paper hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze/60 sm:h-11 sm:w-11'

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

function CountBadge({ count }) {
  if (!count) return null
  return (
    <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-bronze px-1 text-[0.6rem] font-bold text-white shadow-sm ring-2 ring-canvas">
      {count > 99 ? '99+' : count}
    </span>
  )
}

export default function Header() {
  const { itemCount } = useCart()
  const { items: wishlistItems } = useWishlist()
  const { user, logout } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const userMenuRef = useRef(null)
  const location = useLocation()
  const navigate = useNavigate()

  const isAuthenticated = Boolean(user)

  useEffect(() => {
    setMenuOpen(false)
    setSearchOpen(false)
    setUserMenuOpen(false)
  }, [location.pathname, location.search])

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setMenuOpen(false)
        setSearchOpen(false)
        setUserMenuOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 8)
    handleScroll()
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  useEffect(() => {
    if (!userMenuOpen) return undefined
    const handlePointerDown = (event) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target)) {
        setUserMenuOpen(false)
      }
    }
    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [userMenuOpen])

  useEffect(() => {
    if (!menuOpen) return undefined
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [menuOpen])

  const closeAll = () => {
    setMenuOpen(false)
    setSearchOpen(false)
    setUserMenuOpen(false)
  }

  const toggleMenu = () => {
    setMenuOpen((open) => !open)
    setSearchOpen(false)
    setUserMenuOpen(false)
  }

  const toggleSearch = () => {
    setSearchOpen((open) => !open)
    setMenuOpen(false)
    setUserMenuOpen(false)
  }

  const toggleUserMenu = () => {
    setUserMenuOpen((open) => !open)
    setMenuOpen(false)
    setSearchOpen(false)
  }

  const handleSearch = (query) => {
    closeAll()
    navigate(`/shop?q=${encodeURIComponent(query)}`)
  }

  const handleLogout = async () => {
    closeAll()
    await logout()
    navigate('/login', { replace: true })
  }

  const userMenuLink =
    'flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-ink/75 transition-colors hover:bg-canvas hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze/50'

  return (
    <header
      className={cn(
        'sticky top-0 z-40 border-b border-line/80 bg-canvas/85 backdrop-blur-xl transition-shadow duration-300 supports-[backdrop-filter]:bg-canvas/75',
        scrolled && 'shadow-[0_12px_40px_-24px_rgba(22,19,15,0.35)]',
      )}
    >
      <Container>
        <div className="flex h-[4.5rem] items-center justify-between gap-3 lg:h-20">
          <div className="flex items-center gap-1.5 lg:gap-3">
            <button
              type="button"
              className={cn(iconButton, '-ml-1.5 lg:hidden')}
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              onClick={toggleMenu}
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <Logo />
          </div>

          <div className="hidden w-full max-w-md flex-1 lg:block">
            <SearchBar onSubmit={handleSearch} placeholder="Search the collection…" />
          </div>

          <div className="flex items-center gap-0.5 sm:gap-1.5">
            <button
              type="button"
              className={cn(iconButton, 'lg:hidden')}
              aria-label={searchOpen ? 'Close search' : 'Open search'}
              aria-expanded={searchOpen}
              aria-controls="mobile-search"
              onClick={toggleSearch}
            >
              <Search className="h-5 w-5" />
            </button>

            <Link
              to="/wishlist"
              className={cn(iconButton, 'hidden sm:inline-flex')}
              aria-label={
                wishlistItems.length > 0
                  ? `Wishlist, ${wishlistItems.length} items`
                  : 'Wishlist, 0 items'
              }
            >
              <Heart className="h-5 w-5" />
              <CountBadge count={wishlistItems.length} />
            </Link>

            <Link
              to="/cart"
              className={iconButton}
              aria-label={itemCount > 0 ? `Cart, ${itemCount} items` : 'Cart, 0 items'}
            >
              <ShoppingBag className="h-5 w-5" />
              <CountBadge count={itemCount} />
            </Link>

            {isAuthenticated ? (
              <div className="relative ml-1" ref={userMenuRef}>
                <button
                  type="button"
                  className="inline-flex items-center gap-2 rounded-full border border-line bg-paper py-1 pl-1 pr-2.5 text-left shadow-[0_1px_2px_rgba(22,19,15,0.04)] transition-colors hover:border-line-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze/60"
                  aria-label="Account menu"
                  aria-expanded={userMenuOpen}
                  aria-haspopup="menu"
                  onClick={toggleUserMenu}
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ink text-[0.68rem] font-semibold text-cream">
                    {initials(user?.name)}
                  </span>
                  <span className="hidden max-w-24 truncate text-xs font-semibold text-ink xl:block">
                    {user?.name?.split(' ')[0] || 'Account'}
                  </span>
                  <ChevronDown
                    className={cn(
                      'hidden h-3.5 w-3.5 text-muted transition-transform xl:block',
                      userMenuOpen && 'rotate-180',
                    )}
                    aria-hidden="true"
                  />
                </button>
                {userMenuOpen && (
                  <div
                    role="menu"
                    className="animate-scale-in absolute right-0 mt-2.5 w-64 origin-top-right rounded-2xl border border-line bg-paper p-2 shadow-card"
                  >
                    <div className="flex items-center gap-3 rounded-xl bg-canvas/70 px-3 py-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-semibold text-cream">
                        {initials(user?.name)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink">
                          {user?.name || 'Account'}
                        </p>
                        <p className="truncate text-xs text-muted">{user?.email}</p>
                      </div>
                    </div>
                    {user?.role === 'admin' ? (
                      <p className="mt-2 px-3 text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-bronze-dark">
                        Administrator
                      </p>
                    ) : null}
                    <div className="mt-2 space-y-0.5 border-t border-line pt-2">
                      <Link to="/account" onClick={closeAll} role="menuitem" className={userMenuLink}>
                        <User className="h-4 w-4 text-bronze-dark" aria-hidden="true" />
                        My Account
                      </Link>
                      <Link to="/orders" onClick={closeAll} role="menuitem" className={userMenuLink}>
                        <Package className="h-4 w-4 text-bronze-dark" aria-hidden="true" />
                        My Orders
                      </Link>
                      <Link to="/wishlist" onClick={closeAll} role="menuitem" className={userMenuLink}>
                        <Heart className="h-4 w-4 text-bronze-dark" aria-hidden="true" />
                        Wishlist
                      </Link>
                      {user?.role === 'admin' ? (
                        <Link to="/admin" onClick={closeAll} role="menuitem" className={userMenuLink}>
                          <ShieldCheck className="h-4 w-4 text-bronze-dark" aria-hidden="true" />
                          Admin Dashboard
                        </Link>
                      ) : null}
                    </div>
                    <div className="mt-2 border-t border-line pt-2">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleLogout}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-red-600 transition-colors hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300"
                      >
                        <LogOut className="h-4 w-4" aria-hidden="true" />
                        Log out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <Link
                to="/login"
                className="ml-1 inline-flex h-10 items-center gap-2 rounded-full bg-ink px-4 text-xs font-semibold uppercase tracking-[0.12em] text-white transition-colors hover:bg-ink-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze/60 sm:h-11"
              >
                <User className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Sign in</span>
              </Link>
            )}
          </div>
        </div>

        <div className="hidden items-center justify-between border-t border-line/70 py-1 lg:flex">
          <Navbar />
          <p className="hidden items-center gap-2 text-[0.65rem] font-medium uppercase tracking-[0.18em] text-muted xl:flex">
            <span className="h-1 w-1 rounded-full bg-bronze" aria-hidden="true" />
            Curated in Kathmandu · Delivered across Nepal
          </p>
        </div>

        {searchOpen ? (
          <div id="mobile-search" className="animate-fade-in border-t border-line/70 py-3 lg:hidden">
            <SearchBar autoFocus onSubmit={handleSearch} placeholder="Search the collection…" />
          </div>
        ) : null}
      </Container>

      {menuOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <button
            type="button"
            aria-label="Close menu"
            onClick={closeAll}
            className="animate-fade-in absolute inset-0 bg-ink/50 backdrop-blur-sm"
          />
          <div
            id="mobile-menu"
            className="animate-fade-in absolute inset-y-0 left-0 flex w-[86vw] max-w-sm flex-col overflow-y-auto border-r border-line bg-paper shadow-lift"
          >
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <Logo onClick={closeAll} />
              <button
                type="button"
                onClick={closeAll}
                aria-label="Close menu"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full text-ink/70 transition-colors hover:bg-ink/5 hover:text-ink"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 px-4 py-5">
              <p className="px-3.5 pb-2 text-[0.62rem] font-semibold uppercase tracking-[0.22em] text-muted">
                Browse
              </p>
              <Navbar orientation="vertical" onNavigate={closeAll} />

              <div className="mt-6 border-t border-line px-1 pt-5">
                <p className="px-2.5 pb-2 text-[0.62rem] font-semibold uppercase tracking-[0.22em] text-muted">
                  Your account
                </p>
                <div className="space-y-0.5">
                  {isAuthenticated ? (
                    <>
                      <Link
                        to="/account"
                        onClick={closeAll}
                        className="flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium text-ink/75 hover:bg-ink/[0.04] hover:text-ink"
                      >
                        <User className="h-4 w-4 text-bronze-dark" aria-hidden="true" /> My Account
                      </Link>
                      <Link
                        to="/orders"
                        onClick={closeAll}
                        className="flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium text-ink/75 hover:bg-ink/[0.04] hover:text-ink"
                      >
                        <Package className="h-4 w-4 text-bronze-dark" aria-hidden="true" /> My Orders
                      </Link>
                      <Link
                        to="/wishlist"
                        onClick={closeAll}
                        className="flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium text-ink/75 hover:bg-ink/[0.04] hover:text-ink"
                      >
                        <Heart className="h-4 w-4 text-bronze-dark" aria-hidden="true" /> Wishlist
                        {wishlistItems.length > 0 ? (
                          <span className="ml-auto rounded-full bg-bronze px-2 py-0.5 text-[0.65rem] font-bold text-white">
                            {wishlistItems.length}
                          </span>
                        ) : null}
                      </Link>
                      {user?.role === 'admin' ? (
                        <Link
                          to="/admin"
                          onClick={closeAll}
                          className="flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium text-ink/75 hover:bg-ink/[0.04] hover:text-ink"
                        >
                          <ShieldCheck className="h-4 w-4 text-bronze-dark" aria-hidden="true" />
                          Admin Dashboard
                        </Link>
                      ) : null}
                    </>
                  ) : (
                    <Link
                      to="/login"
                      onClick={closeAll}
                      className="flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium text-ink/75 hover:bg-ink/[0.04] hover:text-ink"
                    >
                      <User className="h-4 w-4 text-bronze-dark" aria-hidden="true" /> Sign in
                    </Link>
                  )}
                </div>
              </div>
            </div>
            <div className="border-t border-line bg-canvas/60 px-5 py-5">
              <div className="grid grid-cols-2 gap-2.5">
                {isAuthenticated ? (
                  <Button as={Link} to="/account" variant="secondary" size="sm" onClick={closeAll}>
                    My Account
                  </Button>
                ) : (
                  <Button as={Link} to="/login" variant="secondary" size="sm" onClick={closeAll}>
                    Sign In
                  </Button>
                )}
                <Button as={Link} to="/cart" size="sm" onClick={closeAll}>
                  Cart{itemCount > 0 ? ` (${itemCount})` : ''}
                </Button>
              </div>
              {isAuthenticated ? (
                <Button
                  variant="ghost"
                  size="sm"
                  fullWidth
                  className="mt-2.5 text-red-600 hover:bg-red-50 hover:text-red-700"
                  onClick={handleLogout}
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Log out
                </Button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </header>
  )
}
