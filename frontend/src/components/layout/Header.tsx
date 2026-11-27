import { Link, NavLink, useNavigate } from 'react-router-dom'
import {
  Heart,
  Menu,
  Moon,
  Search,
  ShoppingBag,
  Sun,
  X,
  ChevronRight,
  Store,
  User,
  LogOut,
  ShieldCheck,
  Compass,
  Tag,
  ArrowRight
} from 'lucide-react'
import { useState, useEffect } from 'react'
import { useI18n } from '@/i18n'
import { useTheme } from '@/stores/theme'
import { useAuth } from '@/stores/auth'
import { useCart } from '@/stores/cart'
import { catalogApi } from '@/api/catalog'
import { clsx } from 'clsx'

export function Header() {
  const { t, lang, setLang } = useI18n()
  const { theme, toggle } = useTheme()
  const { user, logout, hasRole } = useAuth()
  const cartItems = useCart((s) => s.items)
  const cartCount = cartItems.reduce((acc, item) => acc + item.quantity, 0)
  const navigate = useNavigate()

  const [drawerOpen, setDrawerOpen] = useState(false)
  const [activeTab, setActiveTab] = useState<'menu' | 'categories'>('menu')
  const [searchQuery, setSearchQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)

  const categories = catalogApi.categories()

  // Prevent background scrolling when mobile drawer is open
  useEffect(() => {
    if (drawerOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => {
      document.body.style.overflow = ''
    }
  }, [drawerOpen])

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (!searchQuery.trim()) return
    navigate(`/shop?q=${encodeURIComponent(searchQuery.trim())}`)
    setSearchOpen(false)
    setDrawerOpen(false)
  }

  const navLinkCls = ({ isActive }: { isActive: boolean }) =>
    clsx(
      'relative py-1 text-xs uppercase tracking-[0.2em] font-medium transition-colors duration-200',
      isActive
        ? 'text-champagne after:absolute after:bottom-0 after:start-0 after:h-[1.5px] after:w-full after:bg-champagne'
        : 'text-[var(--text)]/80 hover:text-champagne'
    )

  return (
    <>
      {/* Top Editorial Ribbon */}
      <div className="border-b border-[var(--border)]/70 bg-[var(--surface)] text-[10px] uppercase tracking-[0.22em] text-[var(--muted)]">
        <div className="container-lux flex h-8 items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-champagne animate-pulse" />
            <span className="font-light">
              {lang === 'ar'
                ? 'خدمة الكونسيرج الفاخرة وشحن مؤمن دولياً'
                : 'Complimentary Concierge & Insured Global Shipping'}
            </span>
          </div>
          <div className="hidden sm:flex items-center gap-4">
            <Link to="/sellers" className="hover:text-champagne transition-colors">
              {lang === 'ar' ? 'دليل البوتيكات المعتمدة' : 'Curated Boutiques'}
            </Link>
            <span className="text-[var(--border)]">|</span>
            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}
              className="font-medium hover:text-champagne transition-colors"
            >
              {lang === 'en' ? 'العربية' : 'English'}
            </button>
          </div>
        </div>
      </div>

      {/* Main Luxury Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-[var(--border)]/80 bg-[var(--bg)]/90 backdrop-blur-md transition-all">
        <div className="container-lux flex h-16 sm:h-20 items-center justify-between gap-4">
          
          {/* Mobile Hamburger Button */}
          <div className="flex items-center gap-1 lg:hidden">
            <button
              type="button"
              className="p-2 -ms-2 rounded-sm text-[var(--text)] hover:text-champagne transition-colors focus:outline-none"
              onClick={() => {
                setActiveTab('menu')
                setDrawerOpen(true)
              }}
              aria-label="Open Navigation"
            >
              <Menu className="h-5 w-5 stroke-[1.5]" />
            </button>
            <button
              type="button"
              className="p-2 rounded-sm text-[var(--text)] hover:text-champagne transition-colors sm:hidden"
              onClick={() => setSearchOpen((prev) => !prev)}
              aria-label="Search"
            >
              <Search className="h-4 w-4 stroke-[1.5]" />
            </button>
          </div>

          {/* Brand Logo & Monogram */}
          <Link to="/" className="group flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-sm border border-champagne/40 bg-gradient-to-br from-champagne/15 to-transparent text-champagne font-display text-lg font-bold tracking-tighter transition-all group-hover:border-champagne group-hover:scale-105">
              V
            </div>
            <div className="flex flex-col">
              <span className="font-display text-xl sm:text-2xl font-medium tracking-[0.28em] text-[var(--text)] group-hover:text-champagne transition-colors">
                {t.brand}
              </span>
              <span className="hidden sm:block -mt-1 text-[8px] uppercase tracking-[0.35em] text-[var(--muted)] font-light">
                Haute Marketplace
              </span>
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center gap-9">
            <NavLink to="/shop" className={navLinkCls}>{t.nav.shop}</NavLink>
            <NavLink to="/categories" className={navLinkCls}>{t.nav.categories}</NavLink>
            <NavLink to="/brands" className={navLinkCls}>{t.nav.brands}</NavLink>
            <NavLink to="/sellers" className={navLinkCls}>{t.nav.sellers}</NavLink>
          </nav>

          {/* Utilities & Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2.5">
            {/* Desktop Search Bar */}
            <form
              onSubmit={handleSearch}
              className="hidden md:flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)]/60 px-3.5 py-1.5 transition-all focus-within:border-champagne focus-within:bg-[var(--surface)] focus-within:ring-1 focus-within:ring-champagne/30"
            >
              <Search className="h-3.5 w-3.5 text-[var(--muted)]" />
              <input
                type="search"
                className="w-36 lg:w-48 border-0 bg-transparent text-xs outline-none placeholder:text-[var(--muted)]/70 text-[var(--text)]"
                placeholder={t.common.search}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </form>

            {/* Theme Toggle */}
            <button
              type="button"
              className="p-2 rounded-sm text-[var(--text)]/80 hover:text-champagne transition-colors"
              onClick={toggle}
              aria-label="Toggle Theme"
              title={theme === 'dark' ? t.common.light : t.common.dark}
            >
              {theme === 'dark' ? <Sun className="h-4 w-4 stroke-[1.5]" /> : <Moon className="h-4 w-4 stroke-[1.5]" />}
            </button>

            {/* Language Switcher Button (Mobile/Tablet) */}
            <button
              type="button"
              className="p-2 text-xs font-medium tracking-wider uppercase text-[var(--text)]/80 hover:text-champagne transition-colors sm:hidden"
              onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}
            >
              {lang === 'en' ? 'ع' : 'EN'}
            </button>

            {/* Wishlist */}
            <Link
              to="/wishlist"
              className="p-2 rounded-sm text-[var(--text)]/80 hover:text-champagne transition-colors"
              aria-label={t.nav.wishlist}
              title={t.nav.wishlist}
            >
              <Heart className="h-4 w-4 stroke-[1.5]" />
            </Link>

            {/* Cart with Badge */}
            <Link
              to="/cart"
              className="relative p-2 rounded-sm text-[var(--text)]/80 hover:text-champagne transition-colors"
              aria-label={t.nav.cart}
              title={t.nav.cart}
            >
              <ShoppingBag className="h-4 w-4 stroke-[1.5]" />
              {cartCount > 0 && (
                <span className="absolute -top-0.5 -end-0.5 flex h-4 min-w-[16px] px-1 items-center justify-center rounded-full bg-champagne text-[10px] font-semibold text-charcoal shadow-sm">
                  {cartCount}
                </span>
              )}
            </Link>

            {/* Auth / Account Trigger */}
            <div className="hidden sm:flex items-center ps-2 border-s border-[var(--border)]">
              {user ? (
                <div className="flex items-center gap-3">
                  {hasRole('Admin', 'SuperAdmin') && (
                    <Link
                      to="/admin"
                      className="text-[11px] uppercase tracking-wider font-medium text-champagne hover:underline"
                    >
                      {t.nav.admin}
                    </Link>
                  )}
                  {hasRole('Vendor') && (
                    <Link
                      to="/seller"
                      className="text-[11px] uppercase tracking-wider text-[var(--text)]/90 hover:text-champagne"
                    >
                      {t.nav.dashboard}
                    </Link>
                  )}
                  <Link
                    to="/account"
                    className="flex items-center gap-1.5 text-xs text-[var(--text)]/90 hover:text-champagne"
                  >
                    <User className="h-3.5 w-3.5 text-champagne" />
                    <span className="max-w-[100px] truncate">{user.fullName || t.nav.account}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => logout()}
                    className="text-[11px] uppercase tracking-wider text-[var(--muted)] hover:text-red-500 transition-colors"
                    title={t.nav.logout}
                  >
                    <LogOut className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-3">
                  <Link
                    to="/login"
                    className="text-xs uppercase tracking-wider text-[var(--text)]/80 hover:text-champagne transition-colors"
                  >
                    {t.nav.login}
                  </Link>
                  <Link
                    to="/register/seller"
                    className="hidden xl:inline-flex items-center gap-1 rounded-sm border border-champagne/40 bg-champagne/5 px-2.5 py-1 text-[11px] uppercase tracking-wider text-champagne hover:bg-champagne hover:text-charcoal transition-all"
                  >
                    <Store className="h-3 w-3" />
                    <span>{t.nav.sellerLogin}</span>
                  </Link>
                </div>
              )}
            </div>

          </div>
        </div>

        {/* Mobile Search Popdown Bar */}
        {searchOpen && (
          <div className="border-t border-[var(--border)] bg-[var(--surface)] px-4 py-3 sm:hidden animate-in fade-in slide-in-from-top-2">
            <form onSubmit={handleSearch} className="flex items-center gap-2">
              <Search className="h-4 w-4 text-[var(--muted)]" />
              <input
                type="search"
                autoFocus
                className="w-full bg-transparent text-sm outline-none text-[var(--text)] placeholder:text-[var(--muted)]"
                placeholder={t.common.search}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <button
                type="button"
                className="text-xs text-[var(--muted)] hover:text-[var(--text)]"
                onClick={() => setSearchOpen(false)}
              >
                <X className="h-4 w-4" />
              </button>
            </form>
          </div>
        )}
      </header>

      {/* Refined Handcrafted Mobile Drawer (Zero Overlap Guaranteed) */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          {/* Backdrop with dark blur */}
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />

          {/* Drawer container with responsive width & full scrollable viewport */}
          <aside className="fixed inset-y-0 start-0 z-50 flex w-full max-w-sm flex-col bg-[var(--bg)] border-e border-[var(--border)] shadow-2xl transition-transform">
            
            {/* Drawer Header */}
            <div className="flex h-16 items-center justify-between border-b border-[var(--border)] px-6 bg-[var(--surface)]">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-sm border border-champagne/50 bg-champagne/10 text-champagne font-display font-bold text-sm">
                  V
                </div>
                <span className="font-display text-lg tracking-[0.2em] font-medium text-[var(--text)]">
                  {t.brand}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-sm p-2 text-[var(--muted)] hover:text-[var(--text)] transition-colors focus:outline-none"
                aria-label="Close menu"
              >
                <X className="h-5 w-5 stroke-[1.5]" />
              </button>
            </div>

            {/* Mobile Search inside Drawer */}
            <div className="border-b border-[var(--border)] p-4 bg-[var(--surface)]/40">
              <form onSubmit={handleSearch} className="flex items-center gap-2 rounded-sm border border-[var(--border)] bg-[var(--surface)] px-3 py-2 focus-within:border-champagne">
                <Search className="h-4 w-4 text-[var(--muted)]" />
                <input
                  type="search"
                  className="w-full bg-transparent text-xs outline-none text-[var(--text)] placeholder:text-[var(--muted)]"
                  placeholder={t.common.search}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </form>
            </div>

            {/* Clear Segmented Tab Switcher: Solves Mobile Overlap */}
            <div className="grid grid-cols-2 border-b border-[var(--border)] bg-[var(--surface)] text-xs uppercase tracking-wider font-medium">
              <button
                type="button"
                className={clsx(
                  'flex items-center justify-center gap-2 py-3 border-b-2 transition-all',
                  activeTab === 'menu'
                    ? 'border-champagne text-champagne bg-champagne/5 font-semibold'
                    : 'border-transparent text-[var(--muted)] hover:text-[var(--text)]'
                )}
                onClick={() => setActiveTab('menu')}
              >
                <Compass className="h-3.5 w-3.5" />
                <span>{lang === 'ar' ? 'القائمة الرئيسية' : 'Main Menu'}</span>
              </button>
              <button
                type="button"
                className={clsx(
                  'flex items-center justify-center gap-2 py-3 border-b-2 transition-all',
                  activeTab === 'categories'
                    ? 'border-champagne text-champagne bg-champagne/5 font-semibold'
                    : 'border-transparent text-[var(--muted)] hover:text-[var(--text)]'
                )}
                onClick={() => setActiveTab('categories')}
              >
                <Tag className="h-3.5 w-3.5" />
                <span>{t.nav.categories}</span>
              </button>
            </div>

            {/* Scrollable Content Area */}
            <div className="flex-1 overflow-y-auto px-6 py-6">
              
              {/* TAB 1: Main Menu */}
              {activeTab === 'menu' && (
                <div className="flex flex-col gap-1">
                  <div className="pb-3 mb-2 border-b border-[var(--border)]/60">
                    <p className="text-[10px] uppercase tracking-[0.25em] text-[var(--muted)] mb-3 font-semibold">
                      {lang === 'ar' ? 'التسوق والاستكشاف' : 'Discover & Curated'}
                    </p>
                    <Link
                      to="/shop"
                      onClick={() => setDrawerOpen(false)}
                      className="flex items-center justify-between py-2.5 text-sm tracking-wide text-[var(--text)] hover:text-champagne transition-colors"
                    >
                      <span>{t.nav.shop}</span>
                      <ChevronRight className="h-4 w-4 text-[var(--muted)] rtl:rotate-180" />
                    </Link>
                    <Link
                      to="/sellers"
                      onClick={() => setDrawerOpen(false)}
                      className="flex items-center justify-between py-2.5 text-sm tracking-wide text-[var(--text)] hover:text-champagne transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <span>{t.nav.sellers}</span>
                        <span className="rounded-full bg-champagne/15 px-2 py-0.5 text-[10px] font-medium text-champagne uppercase">
                          Ateliers
                        </span>
                      </div>
                      <ChevronRight className="h-4 w-4 text-[var(--muted)] rtl:rotate-180" />
                    </Link>
                    <Link
                      to="/brands"
                      onClick={() => setDrawerOpen(false)}
                      className="flex items-center justify-between py-2.5 text-sm tracking-wide text-[var(--text)] hover:text-champagne transition-colors"
                    >
                      <span>{t.nav.brands}</span>
                      <ChevronRight className="h-4 w-4 text-[var(--muted)] rtl:rotate-180" />
                    </Link>
                  </div>

                  {/* Account / Dashboard Links */}
                  <div className="py-3 border-b border-[var(--border)]/60">
                    <p className="text-[10px] uppercase tracking-[0.25em] text-[var(--muted)] mb-3 font-semibold">
                      {lang === 'ar' ? 'الحساب والأذونات' : 'Account & Access'}
                    </p>
                    {user ? (
                      <div className="flex flex-col gap-2">
                        <Link
                          to="/account"
                          onClick={() => setDrawerOpen(false)}
                          className="flex items-center gap-2 py-2 text-sm text-[var(--text)] hover:text-champagne"
                        >
                          <User className="h-4 w-4 text-champagne" />
                          <span>{t.nav.account}</span>
                        </Link>
                        {hasRole('Vendor') && (
                          <Link
                            to="/seller"
                            onClick={() => setDrawerOpen(false)}
                            className="flex items-center gap-2 py-2 text-sm text-champagne font-medium"
                          >
                            <Store className="h-4 w-4" />
                            <span>{t.nav.dashboard} (Seller)</span>
                          </Link>
                        )}
                        {hasRole('Admin', 'SuperAdmin') && (
                          <Link
                            to="/admin"
                            onClick={() => setDrawerOpen(false)}
                            className="flex items-center gap-2 py-2 text-sm text-champagne font-medium"
                          >
                            <ShieldCheck className="h-4 w-4" />
                            <span>{t.nav.admin}</span>
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            logout()
                            setDrawerOpen(false)
                          }}
                          className="flex items-center gap-2 py-2 text-sm text-[var(--muted)] hover:text-red-500 text-start"
                        >
                          <LogOut className="h-4 w-4" />
                          <span>{t.nav.logout}</span>
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-2.5 pt-1">
                        <Link
                          to="/login"
                          onClick={() => setDrawerOpen(false)}
                          className="btn-primary w-full text-center py-2.5 text-xs uppercase tracking-wider"
                        >
                          {t.nav.login}
                        </Link>
                        <Link
                          to="/register"
                          onClick={() => setDrawerOpen(false)}
                          className="btn-outline w-full text-center py-2.5 text-xs uppercase tracking-wider"
                        >
                          {t.nav.register}
                        </Link>
                      </div>
                    )}
                  </div>

                  {/* Boutique Seller Banner */}
                  <div className="mt-4 rounded-sm border border-champagne/30 bg-gradient-to-br from-champagne/10 to-transparent p-4">
                    <p className="font-display text-base font-semibold text-[var(--text)]">
                      {lang === 'ar' ? 'هل تمتلك علامة فاخرة؟' : 'Are you a luxury atelier?'}
                    </p>
                    <p className="mt-1 text-xs text-[var(--muted)] leading-relaxed">
                      {lang === 'ar'
                        ? 'انضم إلى مجتمع دور التصميم المستقلة واعرض قطعك لنخبة المقتنين.'
                        : 'Showcase your curated pieces to discerning collectors worldwide.'}
                    </p>
                    <Link
                      to="/register/seller"
                      onClick={() => setDrawerOpen(false)}
                      className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-champagne hover:underline"
                    >
                      <span>{t.nav.sellerLogin}</span>
                      <ArrowRight className="h-3 w-3 rtl:rotate-180" />
                    </Link>
                  </div>
                </div>
              )}

              {/* TAB 2: Categories List (Completely Separated & Beautiful) */}
              {activeTab === 'categories' && (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between pb-3 mb-2 border-b border-[var(--border)]/60">
                    <span className="text-[10px] uppercase tracking-[0.25em] text-[var(--muted)] font-semibold">
                      {lang === 'ar' ? 'تصفح حسب الفئة' : 'Browse by Department'}
                    </span>
                    <Link
                      to="/categories"
                      onClick={() => setDrawerOpen(false)}
                      className="text-xs text-champagne hover:underline"
                    >
                      {t.common.viewAll}
                    </Link>
                  </div>

                  {categories.map((cat) => (
                    <Link
                      key={cat}
                      to={`/shop?category=${encodeURIComponent(cat)}`}
                      onClick={() => setDrawerOpen(false)}
                      className="group flex items-center justify-between rounded-sm border border-[var(--border)]/60 bg-[var(--surface)]/50 p-3.5 transition-all hover:border-champagne hover:bg-[var(--surface)]"
                    >
                      <div className="flex items-center gap-3">
                        <span className="h-1.5 w-1.5 rounded-full bg-champagne/60 group-hover:bg-champagne transition-colors" />
                        <span className="text-sm font-medium text-[var(--text)] group-hover:text-champagne transition-colors">
                          {cat}
                        </span>
                      </div>
                      <ChevronRight className="h-4 w-4 text-[var(--muted)] group-hover:text-champagne rtl:rotate-180 transition-all group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
                    </Link>
                  ))}
                </div>
              )}

            </div>

            {/* Drawer Footer with Quick Toggles */}
            <div className="border-t border-[var(--border)] p-4 bg-[var(--surface)] flex items-center justify-between text-xs text-[var(--muted)]">
              <button
                type="button"
                className="flex items-center gap-2 hover:text-[var(--text)] transition-colors"
                onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}
              >
                <span>{lang === 'en' ? 'اللغة: العربية' : 'Language: English'}</span>
              </button>
              <button
                type="button"
                className="flex items-center gap-2 hover:text-[var(--text)] transition-colors"
                onClick={toggle}
              >
                {theme === 'dark' ? (
                  <>
                    <Sun className="h-3.5 w-3.5" />
                    <span>{t.common.light}</span>
                  </>
                ) : (
                  <>
                    <Moon className="h-3.5 w-3.5" />
                    <span>{t.common.dark}</span>
                  </>
                )}
              </button>
            </div>

          </aside>
        </div>
      )}
    </>
  )
}
