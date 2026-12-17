import { Navigate, Route, Routes } from 'react-router-dom'

import AuthLayout from './layouts/AuthLayout'
import RootLayout from './layouts/RootLayout'
import ProtectedRoute from './components/ProtectedRoute'

import Login from './pages/Login'
import Register from './pages/Register'
import ForgotPasswordPage from './pages/ForgotPasswordPage'
import ResetPasswordPage from './pages/ResetPasswordPage'

import Home from './pages/Home'
import AccountPage from './pages/AccountPage'
import OrdersPage from './pages/OrdersPage'
import OrderDetailsPage from './pages/OrderDetailsPage'
import Shop from './pages/Shop'
import ProductDetails from './pages/ProductDetails'
import CartPage from './pages/CartPage'
import WishlistPage from './pages/WishlistPage'
import CheckoutPage from './pages/CheckoutPage'
import AdminPage from './pages/AdminPage'
import InfoPage from './pages/InfoPage'
import PlaceholderPage from './pages/PlaceholderPage'

export default function App() {
  return (
    <Routes>
      {/* Public authentication pages only. Never render shop layout before auth. */}
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
      </Route>

      {/* Protected website: unauthenticated users are redirected to /login. */}
      <Route element={<ProtectedRoute />}>
        <Route element={<RootLayout />}>
          <Route index element={<Home />} />

          <Route path="shop" element={<Shop />} />
          <Route path="category/:category" element={<Shop />} />
          <Route path="product/:id" element={<ProductDetails />} />

          <Route path="cart" element={<CartPage />} />
          <Route path="wishlist" element={<WishlistPage />} />
          <Route path="checkout" element={<CheckoutPage />} />

          <Route path="orders" element={<OrdersPage />} />
          <Route path="orders/:id" element={<OrderDetailsPage />} />

          <Route path="account" element={<AccountPage />} />
          <Route path="profile" element={<AccountPage />} />

          <Route path="about" element={<InfoPage page="about" />} />
          <Route path="contact" element={<InfoPage page="contact" />} />
          <Route path="shipping" element={<InfoPage page="shipping" />} />
          <Route path="returns" element={<InfoPage page="returns" />} />
          <Route path="privacy" element={<InfoPage page="privacy" />} />
          <Route path="terms" element={<InfoPage page="terms" />} />

          {/* Admin-only area. Customers cannot access it by URL. */}
          <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
            <Route path="admin" element={<AdminPage />} />
          </Route>

          <Route
            path="*"
            element={
              <PlaceholderPage
                title="Page not found"
                description="The page you are looking for does not exist or may have moved."
              />
            }
          />
        </Route>
      </Route>

      {/* Unknown public URL -> login (ProtectedRoute will handle after auth if needed). */}
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  )
}
