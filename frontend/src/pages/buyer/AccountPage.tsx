import { Link, Navigate } from 'react-router-dom'
import { ArrowUpRight, Heart, MapPin, PackageCheck, RotateCcw, UserRound } from 'lucide-react'
import { useI18n } from '@/i18n'
import { useAuth } from '@/stores/auth'

export function AccountOverview() {
  const { t, lang } = useI18n()
  const user = useAuth((s) => s.user)
  if (!user) return <Navigate to="/login" replace />
  const ar = lang === 'ar'
  const shortcuts = [
    { to: '/account/orders', label: t.buyer.orders, hint: ar ? 'تابع حالة مشترياتك وتفاصيلها' : 'Track purchases and order details', Icon: PackageCheck },
    { to: '/account/addresses', label: t.buyer.addresses, hint: ar ? 'أدر عناوين الشحن المحفوظة' : 'Manage your saved delivery addresses', Icon: MapPin },
    { to: '/account/wishlist', label: t.buyer.wishlist, hint: ar ? 'ارجع إلى القطع التي حفظتها' : 'Return to pieces you have saved', Icon: Heart },
    { to: '/account/returns', label: t.buyer.returns, hint: ar ? 'اطّلع على خيارات الإرجاع والدعم' : 'Review returns and support options', Icon: RotateCcw },
  ]
  return (
    <div className="space-y-7">
      <header className="dashboard-heading">
        <div>
          <p className="dashboard-eyebrow">{t.brand} · {t.buyer.overview}</p>
          <h2 className="font-display text-2xl sm:text-3xl">{ar ? `مرحبًا، ${user.fullName}` : `Welcome, ${user.fullName}`}</h2>
          <p className="mt-2 text-sm text-[var(--muted)]">{ar ? 'كل ما يخص حسابك وتجربة التسوق في مكان واحد.' : 'Your account and shopping experience, thoughtfully organized in one place.'}</p>
        </div>
        <span className="grid h-14 w-14 place-items-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-champagne"><UserRound size={24} /></span>
      </header>
      <section className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="min-w-0">
          <p className="text-xs uppercase tracking-[0.18em] text-[var(--muted)]">{ar ? 'بيانات الحساب' : 'ACCOUNT DETAILS'}</p>
          <p className="mt-2 truncate font-display text-xl">{user.fullName}</p>
          <p className="mt-1 text-sm text-[var(--muted)]">{user.email}</p>
        </div>
        <div className="rounded-full border border-[var(--border)] px-4 py-2 text-xs text-[var(--muted)]">
          {t.common.accountRole}: {user.roles.join(', ')}
        </div>
      </section>
      <section>
        <div className="mb-4 flex items-end justify-between gap-3">
          <div><p className="dashboard-eyebrow">{ar ? 'روابط سريعة' : 'QUICK ACCESS'}</p><h3 className="font-display text-xl">{ar ? 'إدارة حسابك' : 'Manage your account'}</h3></div>
          <Link to="/shop" className="text-xs text-champagne hover:underline">{ar ? 'متابعة التسوق' : 'Continue shopping'}</Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {shortcuts.map(({ to, label, hint, Icon }) => (
            <Link key={to} to={to} className="card group flex items-center gap-4 p-5 transition duration-200 hover:-translate-y-0.5 hover:border-[var(--accent)]">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--surface-2)] text-champagne"><Icon size={19} /></span>
              <span className="min-w-0 flex-1"><span className="block font-medium">{label}</span><span className="mt-1 block text-xs leading-5 text-[var(--muted)]">{hint}</span></span>
              <ArrowUpRight className="h-4 w-4 shrink-0 text-[var(--muted)] transition group-hover:text-champagne" />
            </Link>
          ))}
        </div>
      </section>
    </div>
  )
}
