import { Link, NavLink, useNavigate } from 'react-router-dom'
import { Heart, LayoutDashboard, LogOut, Menu, Moon, Package, Search, ShieldCheck, ShoppingBag, Sun, User, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useI18n } from '@/i18n'
import { useTheme } from '@/stores/theme'
import { useAuth } from '@/stores/auth'
import { useCart } from '@/stores/cart'
import { useWishlist } from '@/stores/wishlist'
import { Logo } from '@/components/brand/Logo'
import { clsx } from 'clsx'

export function initials(name?: string | null, email?: string | null) {
  const src = (name || email || 'V').trim()
  const parts = src.split(/\s+/).filter(Boolean)
  return ((parts[0]?.[0] ?? 'V') + (parts[1]?.[0] ?? '')).toUpperCase()
}

/** EN | عربي and light/dark switches, shared by the storefront and dashboards. */
export function LangThemeSwitches({ className }: { className?: string }) {
  const { lang, setLang, t } = useI18n()
  const { theme, setTheme } = useTheme()
  return (
    <div className={clsx('flex items-center gap-2', className)}>
      <div className="seg" role="group" aria-label={t.common.language}>
        <button type="button" className={clsx(lang === 'en' && 'is-on')} aria-pressed={lang === 'en'} onClick={() => setLang('en')}>EN</button>
        <button type="button" className={clsx(lang === 'ar' && 'is-on')} aria-pressed={lang === 'ar'} onClick={() => setLang('ar')}>عربي</button>
      </div>
      <div className="seg" role="group" aria-label={t.common.theme}>
        <button type="button" className={clsx(theme === 'light' && 'is-on')} aria-pressed={theme === 'light'} aria-label={t.common.light} onClick={() => setTheme('light')}><Sun className="h-3.5 w-3.5" /></button>
        <button type="button" className={clsx(theme === 'dark' && 'is-on')} aria-pressed={theme === 'dark'} aria-label={t.common.dark} onClick={() => setTheme('dark')}><Moon className="h-3.5 w-3.5" /></button>
      </div>
    </div>
  )
}

export function Header() {
  const { t, lang } = useI18n()
  const isAr = lang === 'ar'
  const { user, logout, hasRole } = useAuth()
  const cartCount = useCart((s) => s.count())
  const wishCount = useWishlist((s) => s.items.length)
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [menu, setMenu] = useState(false)
  const [q, setQ] = useState('')
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menu) return
    const onDoc = (e: MouseEvent) => { if (!menuRef.current?.contains(e.target as Node)) setMenu(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(false) }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDoc); document.removeEventListener('keydown', onKey) }
  }, [menu])

  const links = [
    { to: '/', label: t.nav.home, end: true },
    { to: '/shop', label: t.nav.shop },
    { to: '/categories', label: t.nav.categories },
    { to: '/sellers', label: t.nav.sellers },
    { to: '/about', label: t.nav.about },
    { to: '/legal/contact', label: t.legal.contact },
  ]
  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault()
    navigate(`/shop?q=${encodeURIComponent(q.trim())}`)
    setOpen(false)
  }
  const isAdmin = hasRole('Admin', 'SuperAdmin')
  const isVendor = hasRole('Vendor')

  return (
    <header className="site-header sticky top-0 z-40">
      <div className="container-lux flex h-[68px] items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button type="button" className="icon-btn lg:hidden" onClick={() => setOpen(true)} aria-label={isAr ? 'فتح القائمة' : 'Open menu'} aria-expanded={open} aria-controls="mobile-navigation">
            <Menu className="h-5 w-5" />
          </button>
          <Logo />
        </div>

        <nav className="hidden items-center gap-7 lg:flex" aria-label={isAr ? 'التنقل الرئيسي' : 'Main'}>
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => clsx('site-nav-link', isActive && 'is-active')}>{l.label}</NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <form className="site-search hide-sm" onSubmit={submitSearch} role="search">
            <input placeholder={isAr ? 'ابحث عن المنتجات…' : 'Search for products…'} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t.common.search} />
            <button type="submit" aria-label={t.common.search}><Search className="h-4 w-4" style={{ color: 'var(--gold-light)' }} /></button>
          </form>
          <LangThemeSwitches className="hidden xl:flex" />
          <Link to="/wishlist" className="icon-btn" aria-label={t.nav.wishlist}>
            <Heart className="h-[18px] w-[18px]" />
            {wishCount > 0 && <span className="count">{wishCount}</span>}
          </Link>
          <Link to="/cart" className="icon-btn" aria-label={t.nav.cart}>
            <ShoppingBag className="h-[18px] w-[18px]" />
            {cartCount > 0 && <span className="count">{cartCount}</span>}
          </Link>

          {user ? (
            <div className="relative" ref={menuRef}>
              <button type="button" className="icon-btn" style={{ background: 'var(--gold-gradient)', color: 'var(--on-gold)', fontSize: 12, fontWeight: 800 }} onClick={() => setMenu((v) => !v)} aria-haspopup="menu" aria-expanded={menu} aria-label={t.nav.account}>
                {initials(user.fullName, user.email)}
              </button>
              {menu && (
                <div className="menu-pop" role="menu">
                  <div className="px-3 py-2 text-xs" style={{ color: 'var(--muted)' }}>
                    <p className="truncate text-sm font-semibold" style={{ color: 'var(--text)' }}>{user.fullName || user.email}</p>
                    <p className="truncate">{user.email}</p>
                  </div>
                  <div className="my-1 h-px" style={{ background: 'var(--border)' }} />
                  {isAdmin && <Link to="/admin" role="menuitem" onClick={() => setMenu(false)}><ShieldCheck className="h-4 w-4" />{t.nav.admin}</Link>}
                  {isVendor && <Link to="/seller" role="menuitem" onClick={() => setMenu(false)}><LayoutDashboard className="h-4 w-4" />{t.nav.dashboard}</Link>}
                  <Link to="/account" role="menuitem" onClick={() => setMenu(false)}><User className="h-4 w-4" />{t.nav.account}</Link>
                  <Link to="/account/orders" role="menuitem" onClick={() => setMenu(false)}><Package className="h-4 w-4" />{t.buyer.orders}</Link>
                  <div className="my-1 h-px" style={{ background: 'var(--border)' }} />
                  <button type="button" role="menuitem" onClick={() => { setMenu(false); logout(); navigate('/') }}><LogOut className="h-4 w-4" />{t.nav.logout}</button>
                </div>
              )}
            </div>
          ) : (
            <Link to="/login" className="btn-gold hidden px-4 py-2 text-[13px] sm:inline-flex">{t.nav.login}</Link>
          )}
        </div>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/55" onClick={() => setOpen(false)} />
          <div id="mobile-navigation" role="dialog" aria-modal="true" aria-label={isAr ? 'قائمة التنقل' : 'Main navigation'}
            className="absolute inset-y-0 start-0 w-80 max-w-[88vw] overflow-y-auto p-5 shadow-elev" style={{ background: 'var(--nav-bg)', color: 'var(--nav-text)' }}>
            <div className="mb-6 flex items-center justify-between">
              <Logo />
              <button type="button" className="icon-btn" onClick={() => setOpen(false)} aria-label={isAr ? 'إغلاق القائمة' : 'Close menu'}><X className="h-5 w-5" /></button>
            </div>
            <form className="site-search mb-5" onSubmit={submitSearch} role="search">
              <input className="!w-full" placeholder={isAr ? 'ابحث عن المنتجات…' : 'Search for products…'} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t.common.search} />
              <button type="submit" aria-label={t.common.search}><Search className="h-4 w-4" style={{ color: 'var(--gold-light)' }} /></button>
            </form>
            <nav className="flex flex-col gap-1 text-[15px]">
              {links.map((l) => (
                <NavLink key={l.to} to={l.to} end={l.end} onClick={() => setOpen(false)} className={({ isActive }) => clsx('rounded-xl px-3 py-3 transition', isActive ? 'bg-white/10 text-[color:var(--gold-light)]' : 'hover:bg-white/5')}>{l.label}</NavLink>
              ))}
              <div className="my-3 h-px bg-white/10" />
              {user ? (
                <>
                  {isAdmin && <Link className="rounded-xl px-3 py-3 hover:bg-white/5" to="/admin" onClick={() => setOpen(false)}>{t.nav.admin}</Link>}
                  {isVendor && <Link className="rounded-xl px-3 py-3 hover:bg-white/5" to="/seller" onClick={() => setOpen(false)}>{t.nav.dashboard}</Link>}
                  <Link className="rounded-xl px-3 py-3 hover:bg-white/5" to="/account" onClick={() => setOpen(false)}>{t.nav.account}</Link>
                  <button type="button" className="rounded-xl px-3 py-3 text-start hover:bg-white/5" onClick={() => { logout(); setOpen(false); navigate('/') }}>{t.nav.logout}</button>
                </>
              ) : (
                <>
                  <Link className="btn-gold mt-1" to="/login" onClick={() => setOpen(false)}>{t.nav.login}</Link>
                  <Link className="rounded-xl px-3 py-3 hover:bg-white/5" to="/register" onClick={() => setOpen(false)}>{t.nav.register}</Link>
                  <Link className="rounded-xl px-3 py-3 hover:bg-white/5" to="/register/seller" onClick={() => setOpen(false)}>{t.nav.sellerLogin}</Link>
                </>
              )}
            </nav>
            <LangThemeSwitches className="mt-6 justify-between" />
          </div>
        </div>
      )}
    </header>
  )
}
