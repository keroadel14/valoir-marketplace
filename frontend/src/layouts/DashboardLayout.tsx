import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { clsx } from 'clsx'
import {
  Activity, Bell, BadgeCheck, ChevronsLeft, ChevronsRight, ClipboardList, ExternalLink, Heart, LayoutDashboard,
  Eye, LogOut, MapPin, Menu, Package, RotateCcw, ScrollText, Search, Settings as SettingsIcon, ShieldCheck, ShoppingBag, Store, UserRound, Users, Wallet,
} from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { useI18n } from '@/i18n'
import { useAuth } from '@/stores/auth'
import { Logo } from '@/components/brand/Logo'
import { LangThemeSwitches, initials } from '@/components/layout/Header'
import { buyerExtraApi } from '@/api/notifications'
import { localizeStatus } from '@/utils/status'
import { isDemoReadOnly } from '@/utils/demo'

const navIcons = [
  LayoutDashboard, ShoppingBag, MapPin, Heart, RotateCcw, Package, ClipboardList,
  Store, Users, ShieldCheck, Activity, ScrollText, Wallet, BadgeCheck,
]

function getNavIcon(to: string, index: number) {
  if (to.includes('settings')) return SettingsIcon
  if (to.includes('notifications')) return Bell
  if (to.includes('orders')) return ShoppingBag
  if (to.includes('addresses')) return MapPin
  if (to.includes('wishlist')) return Heart
  if (to.includes('returns')) return RotateCcw
  if (to.includes('products')) return Package
  if (to.includes('boutiques') || to.includes('store')) return Store
  if (to.includes('users')) return Users
  if (to.includes('disputes')) return ShieldCheck
  if (to.includes('audit')) return ScrollText
  if (to === '/account' || to === '/seller' || to === '/admin' || to.includes('overview')) return LayoutDashboard
  return navIcons[index % navIcons.length]
}

type Area = 'buyer' | 'seller' | 'admin'
const COLLAPSE_KEY = 'valoir_sidebar_collapsed'

export function DashboardLayout({ title, links }: { title: string; links: { to: string; label: string }[] }) {
  const { lang, t } = useI18n()
  const isAr = lang === 'ar'
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const area: Area = links.some((l) => l.to.startsWith('/admin')) ? 'admin' : links.some((l) => l.to.startsWith('/seller')) ? 'seller' : 'buyer'
  const searchTarget = { buyer: '/shop', seller: '/seller/products', admin: '/admin/products' }[area]

  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSE_KEY) === '1')
  const [open, setOpen] = useState(false) // mobile drawer
  const [bell, setBell] = useState(false)
  const [profile, setProfile] = useState(false)
  const [q, setQ] = useState('')
  const popRef = useRef<HTMLDivElement>(null)

  useEffect(() => { localStorage.setItem(COLLAPSE_KEY, collapsed ? '1' : '0') }, [collapsed])
  useEffect(() => { setOpen(false); setBell(false); setProfile(false) }, [location.pathname])
  useEffect(() => {
    if (!bell && !profile) return
    const onDoc = (e: MouseEvent) => { if (!popRef.current?.contains(e.target as Node)) { setBell(false); setProfile(false) } }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setBell(false); setProfile(false); setOpen(false) } }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDoc); document.removeEventListener('keydown', onKey) }
  }, [bell, profile])

  // Notifications exist for signed-in accounts (GET /buyer/notifications); fail quietly if unavailable.
  const unread = useQuery({
    queryKey: ['notifications-unread'],
    queryFn: () => buyerExtraApi.notifications(1, 1),
    enabled: !!user,
    staleTime: 60_000,
    retry: false,
  })
  const unreadCount = unread.data?.unreadCount ?? 0

  const current = useMemo(() => {
    const exact = links.find((l) => l.to === location.pathname)
    if (exact) return exact.label
    return [...links].sort((a, b) => b.to.length - a.to.length).find((l) => location.pathname.startsWith(l.to + '/'))?.label ?? title
  }, [links, location.pathname, title])

  const areaLabel = { buyer: isAr ? 'حسابي' : 'My account', seller: isAr ? 'لوحة البائع' : 'Seller panel', admin: isAr ? 'الإدارة' : 'Administration' }[area]
  const roleLabel = area === 'admin' ? (isAr ? 'مشرف' : 'Administrator') : area === 'seller' ? (isAr ? 'بائع' : 'Seller') : (isAr ? 'مشتري' : 'Buyer')

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault()
    const term = q.trim()
    navigate(term ? `${searchTarget}?q=${encodeURIComponent(term)}` : searchTarget)
  }

  return (
    <div className={clsx('dash', collapsed && 'is-collapsed', open && 'is-open')} dir={isAr ? 'rtl' : 'ltr'}>
      <div className="dash-scrim" onClick={() => setOpen(false)} aria-hidden="true" />

      <aside className="dash-sidebar" aria-label={areaLabel}>
        <div className="flex h-[68px] shrink-0 items-center justify-between px-5">
          <Logo to="/" compact={collapsed && !open} size={30} />
          <button type="button" className="hidden h-8 w-8 place-items-center rounded-lg text-[color:var(--sb-muted)] hover:bg-white/10 hover:text-[color:var(--gold-light)] lg:grid"
            onClick={() => setCollapsed((v) => !v)} aria-label={collapsed ? (isAr ? 'توسيع الشريط' : 'Expand sidebar') : (isAr ? 'طي الشريط' : 'Collapse sidebar')} aria-expanded={!collapsed}>
            {(collapsed !== isAr) ? <ChevronsRight className="h-4 w-4" /> : <ChevronsLeft className="h-4 w-4" />}
          </button>
        </div>

        <p className="sb-hide px-6 pb-2 pt-3 text-[10px] font-bold uppercase tracking-[0.22em] text-[color:var(--sb-muted)]">{areaLabel}</p>
        <nav className="flex-1 overflow-y-auto pb-3" aria-label={isAr ? `التنقل في ${title}` : `${title} navigation`}>
          {links.map((link, index) => {
            const Icon = getNavIcon(link.to, index)
            return (
              <NavLink key={link.to} to={link.to} end={link.to.split('/').length <= 2 || ['/account', '/seller', '/admin'].includes(link.to)}
                className={({ isActive }) => clsx('sb-link', isActive && 'is-active')} title={collapsed ? link.label : undefined}>
                <Icon className="h-[18px] w-[18px] shrink-0" />
                <span className="sb-label min-w-0 flex-1 truncate">{link.label}</span>
              </NavLink>
            )
          })}
        </nav>

        <div className="sb-card sb-hide">
          {area === 'seller' && (
            <>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[color:var(--gold-light)]">{isAr ? 'متجرك' : 'Your store'}</p>
              <p className="mt-1 text-xs text-[color:var(--sb-muted)]">
                {isAr ? 'حالة البوتيك: ' : 'Boutique status: '}<span className="font-semibold text-on-dark">{user?.boutiqueStatus ? localizeStatus(user.boutiqueStatus, lang) : '—'}</span>
              </p>
              <Link to="/sellers" className="btn-gold mt-3 w-full px-3 py-2 text-xs">{isAr ? 'عرض المتجر' : 'View store'} <ExternalLink className="h-3.5 w-3.5" /></Link>
            </>
          )}
          {area !== 'seller' && (
            <>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[color:var(--gold-light)]">{areaLabel}</p>
              <p className="mt-1 truncate text-xs text-[color:var(--sb-muted)]">{user?.email}</p>
              <Link to="/" className="btn-gold mt-3 w-full px-3 py-2 text-xs">{isAr ? 'العودة للمتجر' : 'Back to storefront'}</Link>
            </>
          )}
        </div>
      </aside>

      <div className="dash-main">
        <header className="dash-topbar">
          <button type="button" className="tb-btn lg:hidden" onClick={() => setOpen(true)} aria-label={isAr ? 'فتح القائمة' : 'Open menu'} aria-expanded={open}>
            <Menu className="h-[18px] w-[18px]" />
          </button>
          <div className="hidden min-w-0 shrink-0 sm:block">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em]" style={{ color: 'var(--accent)' }}>{areaLabel}</p>
            <p className="truncate text-[15px] font-semibold leading-tight">{current}</p>
          </div>

          <form className="search-field ms-auto sm:ms-6" onSubmit={submitSearch} role="search">
            <Search className="h-4 w-4 shrink-0" style={{ color: 'var(--muted)' }} />
            <input value={q} onChange={(e) => setQ(e.target.value)} aria-label={t.common.search}
              placeholder={area === 'buyer' ? (isAr ? 'ابحث في المتجر…' : 'Search the store…') : area === 'seller' ? (isAr ? 'ابحث في منتجاتك…' : 'Search your products…') : (isAr ? 'ابحث في منتجات المنصة…' : 'Search platform products…')} />
          </form>

          <div className="ms-auto hidden items-center gap-2 md:flex"><LangThemeSwitchesDash /></div>

          <div className="relative flex items-center gap-2" ref={popRef}>
            <button type="button" className="tb-btn" aria-label={isAr ? 'الإشعارات' : 'Notifications'} aria-expanded={bell} onClick={() => { setBell((v) => !v); setProfile(false) }}>
              <Bell className="h-[18px] w-[18px]" />
              {unreadCount > 0 && <span className="dot" />}
            </button>
            {bell && (
              <div className="menu-pop" role="dialog" aria-label={isAr ? 'الإشعارات' : 'Notifications'} style={{ minWidth: 260 }}>
                <p className="px-3 py-2 text-sm font-semibold">{isAr ? 'الإشعارات' : 'Notifications'}</p>
                <p className="px-3 pb-3 text-xs" style={{ color: 'var(--muted)' }}>
                  {unreadCount > 0 ? (isAr ? `لديك ${unreadCount} إشعارات غير مقروءة.` : `You have ${unreadCount} unread notification${unreadCount === 1 ? '' : 's'}.`) : (isAr ? 'لا توجد إشعارات جديدة.' : 'You are all caught up.')}
                </p>
                <Link to="/account/notifications" onClick={() => setBell(false)}>{isAr ? 'عرض كل الإشعارات' : 'View all notifications'}</Link>
              </div>
            )}

            <button type="button" className="flex shrink-0 items-center gap-2 rounded-full border py-1 pe-3 ps-1" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
              onClick={() => { setProfile((v) => !v); setBell(false) }} aria-haspopup="menu" aria-expanded={profile} aria-label={isAr ? 'الحساب' : 'Account menu'}>
              <span className="grid h-8 w-8 place-items-center rounded-full text-[12px] font-extrabold" style={{ background: 'var(--gold-gradient)', color: 'var(--on-gold)' }}>{initials(user?.fullName, user?.email)}</span>
              <span className="hidden text-start leading-tight sm:block">
                <span className="block max-w-[120px] truncate text-[13px] font-semibold">{user?.fullName || user?.email}</span>
                <span className="block text-[11px]" style={{ color: 'var(--muted)' }}>{roleLabel}</span>
              </span>
            </button>
            {profile && (
              <div className="menu-pop" role="menu">
                <Link to="/account" role="menuitem"><UserRound className="h-4 w-4" />{t.nav.account}</Link>
                <Link to="/" role="menuitem"><ShoppingBag className="h-4 w-4" />{isAr ? 'العودة للمتجر' : 'Back to storefront'}</Link>
                <div className="my-1 h-px" style={{ background: 'var(--border)' }} />
                <button type="button" role="menuitem" onClick={() => { logout(); navigate('/') }}><LogOut className="h-4 w-4" />{t.nav.logout}</button>
              </div>
            )}
          </div>
        </header>

        <main className="dash-content" key={location.pathname} id="dashboard-main">
          {isDemoReadOnly(user?.email) && (
            <div
              role="status"
              data-testid="demo-read-only"
              className="mb-5 flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm"
              style={{ borderColor: 'color-mix(in srgb, var(--warning) 40%, transparent)', background: 'color-mix(in srgb, var(--warning) 10%, transparent)' }}
            >
              <Eye className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--warning)' }} aria-hidden />
              <div>
                <p className="font-semibold">{isAr ? 'حساب عرض فقط' : 'View-only demo'}</p>
                <p className="mt-0.5 text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
                  {isAr
                    ? 'تقدر تتفرج على كل الشاشات، بس أي تعديل (اعتماد، إيقاف، إخفاء، استرداد) مقفول على السيرفر.'
                    : 'You can open every screen, but changes (approve, suspend, unlist, refund) are turned off on the server.'}
                </p>
              </div>
            </div>
          )}
          <Outlet />
        </main>
      </div>
    </div>
  )
}

/** Dashboard variant of the language/theme switches (the storefront ones are styled for the dark top bar). */
function LangThemeSwitchesDash() {
  return (
    <div className="[&_.seg]:border-[var(--border)] [&_.seg_button]:text-[color:var(--muted)] [&_.seg_button.is-on]:text-[color:var(--on-gold)]">
      <LangThemeSwitches />
    </div>
  )
}

export function SellerLayout({ title, links }: { title: string; links: { to: string; label: string }[] }) {
  return <DashboardLayout title={title} links={links} />
}