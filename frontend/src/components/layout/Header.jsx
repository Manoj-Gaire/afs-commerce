import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  LogOut,
  Menu,
  Search,
  ShieldCheck,
  ShoppingBag,
  User,
  X,
  Heart,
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
  'inline-flex h-10 w-10 items-center justify-center rounded-full text-ink/80 transition-colors hover:bg-ink/5 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze/60'

export default function Header() {
  const { itemCount } = useCart()
  const { items: wishlistItems } = useWishlist()
  const { user, logout } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()

  const isAuthenticated = Boolean(user)

  useEffect(() => {
    setMenuOpen(false)
    setSearchOpen(false)
    setUserMenuOpen(false)
  }, [location.pathname])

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

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas/85 backdrop-blur supports-[backdrop-filter]:bg-canvas/70">
      <Container>
        <div className="flex h-16 items-center justify-between gap-3 lg:h-20">
          <div className="flex items-center gap-2 lg:gap-3">
            <button
              type="button"
              className={cn(iconButton, 'lg:hidden')}
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              onClick={toggleMenu}
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <Logo />
          </div>

          <div className="hidden w-full max-w-sm flex-1 lg:block">
            <SearchBar onSubmit={handleSearch} />
          </div>

          <div className="flex items-center gap-1 sm:gap-2">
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
              className={cn(iconButton, 'relative')}
              aria-label={
                wishlistItems.length > 0
                  ? `Wishlist, ${wishlistItems.length} items`
                  : 'Wishlist, 0 items'
              }
            >
              <Heart className="h-5 w-5" />
              {wishlistItems.length > 0 ? (
                <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-bronze px-1 text-[0.62rem] font-bold text-white">
                  {wishlistItems.length > 99 ? '99+' : wishlistItems.length}
                </span>
              ) : null}
            </Link>

            <Link
              to="/cart"
              className={cn(iconButton, 'relative')}
              aria-label={itemCount > 0 ? `Cart, ${itemCount} items` : 'Cart, 0 items'}
            >
              <ShoppingBag className="h-5 w-5" />
              {itemCount > 0 ? (
                <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-bronze px-1 text-[0.62rem] font-bold text-white">
                  {itemCount > 99 ? '99+' : itemCount}
                </span>
              ) : null}
            </Link>

            {isAuthenticated ? (
              <div className="relative">
                <button
                  type="button"
                  className={iconButton}
                  aria-label="Account"
                  aria-expanded={userMenuOpen}
                  aria-haspopup="menu"
                  onClick={toggleUserMenu}
                >
                  <User className="h-5 w-5" />
                </button>
                {userMenuOpen && (
                  <div className="absolute right-0 mt-2 w-48 rounded-xl border border-line bg-paper shadow-lg py-2 z-50">
                    <div className="flex items-center gap-3 px-4 py-3 border-b border-line/50">
                      <div className="h-8 w-8 rounded-full bg-ink/10 flex items-center justify-center">
                        <User className="h-4 w-4 text-ink" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-ink">{user?.name || 'Account'}</p>
                        <p className="text-xs text-muted">{user?.email}</p>
                      </div>
                    </div>
                    <Link
                      to="/account"
                      onClick={closeAll}
                      className="flex items-center gap-2 px-4 py-2 text-sm text-ink/70 hover:bg-ink/5 hover:text-ink transition-colors"
                    >
                      <User className="h-4 w-4" aria-hidden="true" />
                      My Account
                    </Link>
                    <Link
                      to="/orders"
                      onClick={closeAll}
                      className="flex items-center gap-2 px-4 py-2 text-sm text-ink/70 hover:bg-ink/5 hover:text-ink transition-colors"
                    >
                      <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                      My Orders
                    </Link>
                    <Link
                      to="/wishlist"
                      onClick={closeAll}
                      className="flex items-center gap-2 px-4 py-2 text-sm text-ink/70 hover:bg-ink/5 hover:text-ink transition-colors"
                    >
                      <Heart className="h-4 w-4" aria-hidden="true" />
                      Wishlist
                    </Link>
                    {user?.role === 'admin' ? (
                      <Link
                        to="/admin"
                        onClick={closeAll}
                        className="flex items-center gap-2 px-4 py-2 text-sm text-ink/70 hover:bg-ink/5 hover:text-ink transition-colors"
                      >
                        <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                        Admin Panel
                      </Link>
                    ) : null}
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors"
                    >
                      <LogOut className="h-4 w-4" aria-hidden="true" />
                      Log out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link to="/login" className={iconButton} aria-label="Sign in">
                <User className="h-5 w-5" />
              </Link>
            )}
          </div>
        </div>

        <div className="hidden border-t border-line/70 py-1 lg:block">
          <Navbar />
        </div>

        {searchOpen ? (
          <div id="mobile-search" className="border-t border-line py-3 lg:hidden">
            <SearchBar autoFocus onSubmit={handleSearch} />
          </div>
        ) : null}
      </Container>

      {menuOpen ? (
        <div id="mobile-menu" className="border-t border-line bg-canvas lg:hidden">
          <Container className="py-4">
            <Navbar orientation="vertical" onNavigate={closeAll} />
            <div className="mt-4 grid grid-cols-2 gap-3">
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
                variant="secondary"
                size="sm"
                fullWidth
                className="mt-3"
                onClick={handleLogout}
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Log out
              </Button>
            ) : null}
          </Container>
        </div>
      ) : null}
    </header>
  )
}
