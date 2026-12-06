import { Link, NavLink, Outlet } from 'react-router-dom'
import { clsx } from 'clsx'
import { useI18n } from '@/i18n'
import {
  Activity, ArrowLeft, ArrowUpRight, BadgeCheck, ClipboardList, Compass,
  Heart, LayoutDashboard, MapPin, Package, RotateCcw, ScrollText, ShieldCheck,
  ShoppingBag, Store, Users, Wallet,
} from 'lucide-react'

const navIcons = [
  LayoutDashboard, ShoppingBag, MapPin, Heart, RotateCcw, Package, ClipboardList,
  Store, Users, ShieldCheck, Activity, ScrollText, Wallet, BadgeCheck,
]

function getNavIcon(to: string, index: number) {
  if (to.includes('orders')) return ShoppingBag
  if (to.includes('addresses')) return MapPin
  if (to.includes('wishlist')) return Heart
  if (to.includes('returns')) return RotateCcw
  if (to.includes('products')) return Package
  if (to.includes('boutiques') || to.includes('store')) return Store
  if (to.includes('users')) return Users
  if (to.includes('disputes')) return ShieldCheck
  if (to.includes('audit')) return ScrollText
  if (to.includes('overview') || to === '/account' || to === '/seller' || to === '/admin') return LayoutDashboard
  return navIcons[index % navIcons.length]
}

export function DashboardLayout({
  title,
  links,
}: {
  title: string
  links: { to: string; label: string }[]
}) {
  const { lang } = useI18n()
  const isAr = lang === 'ar'
  const isSeller = links.some((link) => link.to.startsWith('/seller'))
  const eyebrow = isSeller ? 'VALOIR ATELIER' : title.toUpperCase()

  return (
    <section className="dashboard-shell" dir={isAr ? 'rtl' : 'ltr'}>
      <div className="container-lux py-8 sm:py-10 lg:py-12">
        <div className="dashboard-heading mb-7 sm:mb-9">
          <div>
            <p className="dashboard-eyebrow">{eyebrow}</p>
            <h1 className="section-title mt-2">{title}</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--muted)]">
              {isAr
                ? (isSeller ? 'أدر متجرك ومنتجاتك وطلبات عملائك من مكان واحد.' : 'مساحتك الشخصية لمتابعة حسابك وطلباتك وتفاصيلك.')
                : (isSeller ? 'Manage your boutique, products and customer orders in one place.' : 'Your personal space to keep everything organized and up to date.')}
            </p>
          </div>
          <Link to="/shop" className="dashboard-store-link">
            <Compass className="h-4 w-4" />
            <span>{isAr ? 'استكشف المتجر' : 'Explore marketplace'}</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-[245px_minmax(0,1fr)] xl:gap-8">
          <aside className="dashboard-sidebar">
            <div className="dashboard-sidebar-label">{isAr ? 'مساحة العمل' : 'WORKSPACE'}</div>
            <nav aria-label={isAr ? `التنقل في ${title}` : `${title} navigation`} className="dashboard-nav">
              {links.map((link, index) => {
                const Icon = getNavIcon(link.to, index)
                return (
                  <NavLink
                    key={link.to}
                    to={link.to}
                    end={link.to.split('/').length <= 3}
                    className={({ isActive }) => clsx('dashboard-nav-link', isActive && 'is-active')}
                  >
                    <Icon className="h-[17px] w-[17px] shrink-0" />
                    <span className="min-w-0 flex-1 truncate">{link.label}</span>
                    <ArrowLeft className="dashboard-nav-arrow h-3.5 w-3.5" />
                  </NavLink>
                )
              })}
            </nav>
            <div className="dashboard-sidebar-footer">
              <div className="flex items-center gap-2 text-[var(--text)]">
                <span className="dashboard-status-dot" />
                <span className="text-xs font-semibold">{isAr ? 'عضو VALOIR' : 'VALOIR MEMBER'}</span>
              </div>
              <p className="mt-2 text-xs leading-5 text-[var(--muted)]">{isAr ? 'تجربة متكاملة، من اكتشاف المنتجات حتى استلامها.' : 'A considered experience, from discovery to delivery.'}</p>
              <Link to="/" className="mt-4 inline-flex items-center gap-2 text-xs font-medium text-[var(--accent-strong)] hover:underline">
                <ArrowLeft className="h-3.5 w-3.5" /> {isAr ? 'العودة للمتجر' : 'Back to storefront'}
              </Link>
            </div>
          </aside>

          <main className="dashboard-content min-w-0" key={title} id="dashboard-main">
            <Outlet />
          </main>
        </div>
      </div>
    </section>
  )
}

export function SellerLayout({ title, links }: { title: string; links: { to: string; label: string }[] }) {
  return <DashboardLayout title={title} links={links} />
}
