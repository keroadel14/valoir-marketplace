import { Suspense, lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { I18nProvider, useI18n } from '@/i18n'
import { MainLayout } from '@/layouts/MainLayout'
import { DashboardLayout } from '@/layouts/DashboardLayout'
import { ProtectedRoute } from '@/components/auth/ProtectedRoute'
import { ErrorBoundary } from '@/components/common/ErrorBoundary'
import { ScrollToTop } from '@/components/common/ScrollToTop'
import { HomePage } from '@/pages/public/HomePage'
import { ShopPage } from '@/pages/public/ShopPage'
import { ProductPage } from '@/pages/public/ProductPage'
import { CategoriesPage, BrandsPage, SellersPage, BoutiquePage, NotFoundPage } from '@/pages/public/SimplePages'
import { LoginPage } from '@/pages/auth/LoginPage'
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage'
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage'
import { RegisterBuyerPage } from '@/pages/auth/RegisterBuyerPage'
import { RegisterSellerPage } from '@/pages/auth/RegisterSellerPage'
import { CartPage } from '@/pages/buyer/CartPage'
import { CheckoutPage } from '@/pages/buyer/CheckoutPage'
import { WishlistPage } from '@/pages/buyer/WishlistPage'
import { AccountOverview } from '@/pages/buyer/AccountPage'
import { OrdersPage } from '@/pages/buyer/OrdersPage'
import { OrderDetailPage } from '@/pages/buyer/OrderDetailPage'
import { AddressesPage } from '@/pages/buyer/AddressesPage'
import { NotificationsPage } from '@/pages/buyer/NotificationsPage'
import { SettingsPage } from '@/pages/SettingsPage'
import { BuyerReturnsPage } from '@/pages/buyer/ReturnsPage'
const SellerOverview = lazy(() => import('@/pages/seller/SellerPages').then((m) => ({ default: m.SellerOverview })))
const SellerProducts = lazy(() => import('@/pages/seller/SellerPages').then((m) => ({ default: m.SellerProducts })))
const SellerOrders = lazy(() => import('@/pages/seller/SellerPages').then((m) => ({ default: m.SellerOrders })))
const SellerStore = lazy(() => import('@/pages/seller/SellerPages').then((m) => ({ default: m.SellerStore })))
const AdminOverviewPage = lazy(() => import('@/pages/admin/AdminDashboard').then((m) => ({ default: m.AdminOverviewPage })))
const AdminBoutiquesPage = lazy(() => import('@/pages/admin/AdminDashboard').then((m) => ({ default: m.AdminBoutiquesPage })))
const AdminProductsPage = lazy(() => import('@/pages/admin/AdminDashboard').then((m) => ({ default: m.AdminProductsPage })))
const AdminOrdersPage = lazy(() => import('@/pages/admin/AdminDashboard').then((m) => ({ default: m.AdminOrdersPage })))
const AdminUsersPage = lazy(() => import('@/pages/admin/AdminDashboard').then((m) => ({ default: m.AdminUsersPage })))
const AdminDisputesPage = lazy(() => import('@/pages/admin/AdminDashboard').then((m) => ({ default: m.AdminDisputesPage })))
const AdminAuditPage = lazy(() => import('@/pages/admin/AdminDashboard').then((m) => ({ default: m.AdminAuditPage })))
const AdminPlaceholder = lazy(() => import('@/pages/admin/AdminDashboard').then((m) => ({ default: m.AdminPlaceholder })))
import { PrivacyPage, TermsPage, ShippingPage, ReturnsPage, FaqPage, ContactPage } from '@/pages/legal/LegalPages'
import { AboutPage } from '@/pages/public/AboutPage'

const qc = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: false } },
})

function BuyerShell() {
  const { t, lang } = useI18n()
  return (
    <DashboardLayout
      title={t.nav.account}
      links={[
        { to: '/account', label: t.buyer.overview },
        { to: '/account/orders', label: t.buyer.orders },
        { to: '/account/addresses', label: t.buyer.addresses },
        { to: '/account/wishlist', label: t.buyer.wishlist },
        { to: '/account/notifications', label: lang === 'ar' ? 'الإشعارات' : 'Notifications' },
        { to: '/account/returns', label: t.buyer.returns },
        { to: '/account/settings', label: lang === 'ar' ? 'الإعدادات' : 'Settings' },
      ]}
    />
  )
}

function SellerShell() {
  const { t, lang } = useI18n()
  return (
    <DashboardLayout
      title={t.seller.workspace}
      links={[
        { to: '/seller', label: t.seller.overview },
        { to: '/seller/products', label: t.seller.products },
        { to: '/seller/orders', label: t.seller.orders },
        { to: '/seller/store', label: t.seller.store },
        { to: '/seller/settings', label: lang === 'ar' ? 'الإعدادات' : 'Settings' },
      ]}
    />
  )
}

function AdminShell() {
  const { t, lang } = useI18n()
  return (
    <DashboardLayout
      title={t.nav.admin}
      links={[
        { to: '/admin', label: t.admin.overview },
        { to: '/admin/boutiques', label: t.admin.boutiques },
        { to: '/admin/products', label: t.admin.products },
        { to: '/admin/orders', label: t.admin.orders },
        { to: '/admin/users', label: t.admin.users },
        { to: '/admin/disputes', label: t.admin.disputes },
        { to: '/admin/audit', label: t.admin.audit },
        { to: '/admin/settings', label: lang === 'ar' ? 'الإعدادات' : 'Settings' },
      ]}
    />
  )
}

export default function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={qc}>
        <I18nProvider>
          <BrowserRouter>
            <ScrollToTop />
            <Suspense fallback={<div className="grid min-h-[40vh] place-items-center"><div className="skeleton h-10 w-48" /></div>}>
            <Routes>
              <Route element={<MainLayout />}>
                <Route index element={<HomePage />} />
                <Route path="shop" element={<ShopPage />} />
                <Route path="product/:slug" element={<ProductPage />} />
                <Route path="categories" element={<CategoriesPage />} />
                <Route path="brands" element={<BrandsPage />} />
                <Route path="sellers" element={<SellersPage />} />
                <Route path="sellers/:slug" element={<BoutiquePage />} />
                <Route path="cart" element={<CartPage />} />
                <Route path="checkout" element={<CheckoutPage />} />
                <Route path="wishlist" element={<WishlistPage />} />
                <Route path="login" element={<LoginPage />} />
                <Route path="forgot-password" element={<ForgotPasswordPage />} />
                <Route path="reset-password" element={<ResetPasswordPage />} />
                <Route path="register" element={<RegisterBuyerPage />} />
                <Route path="register/seller" element={<RegisterSellerPage />} />
                <Route path="legal/privacy" element={<PrivacyPage />} />
                <Route path="legal/terms" element={<TermsPage />} />
                <Route path="legal/shipping" element={<ShippingPage />} />
                <Route path="legal/returns" element={<ReturnsPage />} />
                <Route path="about" element={<AboutPage />} />
                <Route path="legal/faq" element={<FaqPage />} />
                <Route path="legal/contact" element={<ContactPage />} />
                <Route path="help" element={<FaqPage />} />

                <Route path="*" element={<NotFoundPage />} />
              </Route>
              {/* Dashboards render in their own full-page shell (no storefront header/footer); URLs unchanged */}
              {/* Buyer Protected Routes */}
              <Route element={<ProtectedRoute />}>
                <Route path="account" element={<BuyerShell />}>
                  <Route index element={<AccountOverview />} />
                  <Route path="orders" element={<OrdersPage />} />
                  <Route path="orders/:id" element={<OrderDetailPage />} />
                  <Route path="addresses" element={<AddressesPage />} />
                  <Route path="returns" element={<BuyerReturnsPage />} />
                  <Route path="wishlist" element={<WishlistPage />} />
                  <Route path="notifications" element={<NotificationsPage />} />
                  <Route path="settings" element={<SettingsPage />} />
                </Route>
              </Route>

              {/* Seller Protected Routes */}
              <Route element={<ProtectedRoute roles={['Vendor', 'Admin', 'SuperAdmin']} />}>
                <Route path="seller" element={<SellerShell />}>
                  <Route index element={<SellerOverview />} />
                  <Route path="products" element={<SellerProducts />} />
                  <Route path="orders" element={<SellerOrders />} />
                  <Route path="store" element={<SellerStore />} />
                  <Route path="settings" element={<SettingsPage />} />
                </Route>
              </Route>

              {/* Admin Protected Routes */}
              <Route element={<ProtectedRoute roles={['Admin', 'SuperAdmin']} />}>
                <Route path="admin" element={<AdminShell />}>
                  <Route index element={<AdminOverviewPage />} />
                  <Route path="boutiques" element={<AdminBoutiquesPage />} />
                  <Route path="products" element={<AdminProductsPage />} />
                  <Route path="orders" element={<AdminOrdersPage />} />
                  <Route path="users" element={<AdminUsersPage />} />
                  <Route path="disputes" element={<AdminDisputesPage />} />
                  <Route path="audit" element={<AdminAuditPage />} />
                  <Route path="settings" element={<SettingsPage />} />
                </Route>
              </Route>


              <Route path="/home" element={<Navigate to="/" replace />} />
            </Routes>
            </Suspense>
          </BrowserRouter>
        </I18nProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  )
}