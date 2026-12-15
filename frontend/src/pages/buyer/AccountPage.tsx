import { useMemo } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowUpRight, Award, DollarSign, Heart, MapPin, PackageCheck, RotateCcw, ShoppingBag, Truck } from 'lucide-react'
import { useI18n } from '@/i18n'
import { useAuth } from '@/stores/auth'
import { useWishlist } from '@/stores/wishlist'
import { buyerApi, type BuyerOrderListItem } from '@/api/buyer'
import { PageHeader, Panel, KpiCard, EmptyBlock, StatusBadge, Skeleton } from '@/components/dashboard/ui'
import { BarChart } from '@/components/charts/BarChart'

const PAID = ['Paid', 'Processing', 'Shipped', 'Delivered']
const money = (n: number) => `$${Number(n || 0).toLocaleString()}`

export function AccountOverview() {
  const { t, lang } = useI18n()
  const user = useAuth((s) => s.user)
  const wishCount = useWishlist((s) => s.items.length)
  const orders = useQuery({ queryKey: ['buyer-orders'], queryFn: () => buyerApi.listOrders({ page: 1 }), enabled: !!user })
  const addresses = useQuery({ queryKey: ['buyer-addresses'], queryFn: buyerApi.listAddresses, enabled: !!user })
  const loyalty = useQuery({ queryKey: ['buyer-loyalty'], queryFn: buyerApi.loyalty, enabled: !!user, retry: false })

  const view = useMemo(() => {
    const items: BuyerOrderListItem[] = orders.data?.items ?? []
    const paid = items.filter((o) => PAID.includes(o.status))
    const byMonth = new Map<string, number>()
    paid.forEach((o) => {
      const d = new Date(o.createdAt)
      const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      byMonth.set(k, (byMonth.get(k) ?? 0) + Number(o.totalAmount || 0))
    })
    const chart = [...byMonth.entries()].sort().slice(-6).map(([k, v]) => {
      const [y, m] = k.split('-').map(Number)
      return { label: new Date(y, m - 1, 1).toLocaleDateString(lang, { month: 'short' }), value: v }
    })
    return {
      spent: paid.reduce((s, o) => s + Number(o.totalAmount || 0), 0),
      inTransit: items.filter((o) => o.status === 'Shipped' || o.status === 'Processing').length,
      recent: [...items].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).slice(0, 4),
      chart,
    }
  }, [orders.data, lang])

  if (!user) return <Navigate to="/login" replace />
  const ar = lang === 'ar'
  const L = orders.isLoading

  const shortcuts = [
    { to: '/account/orders', label: t.buyer.orders, hint: ar ? 'تابع حالة مشترياتك وتفاصيلها' : 'Track purchases and order details', Icon: PackageCheck },
    { to: '/account/addresses', label: t.buyer.addresses, hint: ar ? 'أدر عناوين الشحن المحفوظة' : 'Manage your saved delivery addresses', Icon: MapPin },
    { to: '/account/wishlist', label: t.buyer.wishlist, hint: ar ? 'ارجع إلى القطع التي حفظتها' : 'Return to pieces you have saved', Icon: Heart },
    { to: '/account/returns', label: t.buyer.returns, hint: ar ? 'اطّلع على خيارات الإرجاع والدعم' : 'Review returns and support options', Icon: RotateCcw },
  ]

  return (
    <div className="space-y-6">
      <PageHeader title={ar ? `مرحباً، ${user.fullName}` : `Welcome back, ${user.fullName}`} subtitle={ar ? 'ملخص مشترياتك وحسابك.' : "Here's your shopping summary."}
        actions={<Link to="/shop" className="btn-gold px-5 py-2.5 text-[13px]"><ShoppingBag className="h-4 w-4" />{ar ? 'متابعة التسوق' : 'Continue shopping'}</Link>} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard loading={L} testId="acc-orders" label={ar ? 'إجمالي الطلبات' : 'Total Orders'} value={String(orders.data?.totalCount ?? 0)} icon={<PackageCheck className="h-5 w-5" />} />
        <KpiCard loading={L} label={ar ? 'إجمالي الإنفاق' : 'Total Spent'} value={money(view.spent)} icon={<DollarSign className="h-5 w-5" />} hint={ar ? 'الطلبات المدفوعة فقط' : 'Paid orders only'} />
        <KpiCard loading={L} label={ar ? 'قيد الشحن' : 'In progress'} value={String(view.inTransit)} icon={<Truck className="h-5 w-5" />} />
        <KpiCard loading={false} label={ar ? 'المفضلة' : 'Wishlist items'} value={String(wishCount)} icon={<Heart className="h-5 w-5" />} hint={addresses.data ? `${addresses.data.length} ${ar ? 'عنوان محفوظ' : 'saved addresses'}` : undefined} />
      </div>

      {loyalty.data && (
        <div className="card flex flex-wrap items-center gap-4 p-5" data-testid="loyalty-card">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl" style={{ background: 'var(--gold-gradient)', color: 'var(--on-gold)' }}><Award className="h-5 w-5" /></span>
          <div className="min-w-0 flex-1">
            <p className="font-display text-xl font-semibold">{loyalty.data.points.toLocaleString()} {ar ? 'نقطة' : 'points'} · {loyalty.data.tier}</p>
            <p className="text-xs" style={{ color: 'var(--muted)' }}>
              {loyalty.data.nextTier && loyalty.data.nextTierAt != null
                ? (ar ? `أنفق ${money(loyalty.data.nextTierAt - loyalty.data.totalSpent)} إضافية للوصول إلى ${loyalty.data.nextTier}.` : `Spend ${money(loyalty.data.nextTierAt - loyalty.data.totalSpent)} more to reach ${loyalty.data.nextTier}.`)
                : (ar ? 'وصلت لأعلى مستوى.' : 'You have reached the top tier.')}
              {' '}{ar ? 'نقطة واحدة لكل 10 تنفقها على الطلبات المدفوعة.' : '1 point for every 10 spent on paid orders.'}
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-3">
        <Panel className="xl:col-span-2" title={ar ? 'إنفاقك الشهري' : 'Your spending'}>
          {L ? <Skeleton className="h-[240px] w-full" /> : view.chart.length > 0 ? (
            <BarChart data={view.chart} format={money} height={240} ariaLabel={ar ? 'الإنفاق الشهري' : 'Monthly spending'} />
          ) : (
            <EmptyBlock icon={<DollarSign className="h-6 w-6" />} title={ar ? 'لا توجد مشتريات بعد' : 'No purchases yet'} text={ar ? 'سيظهر إنفاقك هنا بعد أول طلب مدفوع.' : 'Your spending will appear here after your first paid order.'} />
          )}
        </Panel>
        <Panel bodyClassName="!p-0" title={ar ? 'أحدث الطلبات' : 'Recent Orders'} action={<Link to="/account/orders" className="text-xs font-semibold" style={{ color: 'var(--accent-strong)' }}>{ar ? 'عرض الكل' : 'View all'} →</Link>}>
          {L ? <div className="space-y-3 p-5"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></div> : view.recent.length === 0 ? (
            <EmptyBlock title={ar ? 'لا توجد طلبات' : 'No orders yet'} />
          ) : (
            <ul className="divide-y divide-[var(--border)]">
              {view.recent.map((o) => (
                <li key={o.id}>
                  <Link to={`/account/orders/${o.id}`} className="flex items-center justify-between gap-3 px-5 py-3.5 text-sm transition hover:bg-[var(--accent-soft)]">
                    <span><span className="block font-mono text-xs font-semibold">{o.orderNumber}</span><span className="text-xs" style={{ color: 'var(--muted)' }}>{new Date(o.createdAt).toLocaleDateString(lang)}</span></span>
                    <span className="flex flex-col items-end gap-1"><b>{money(o.totalAmount)}</b><StatusBadge status={o.status} /></span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <section>
        <h2 className="mb-4 font-display text-xl font-semibold">{ar ? 'روابط سريعة' : 'Quick access'}</h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {shortcuts.map(({ to, label, hint, Icon }) => (
            <Link key={to} to={to} className="card group flex items-center gap-4 p-5 transition hover:-translate-y-0.5 hover:border-[color:var(--gold)]">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl" style={{ background: 'var(--accent-soft)', color: 'var(--accent-strong)' }}><Icon size={19} /></span>
              <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{label}</span><span className="mt-0.5 block text-xs leading-5" style={{ color: 'var(--muted)' }}>{hint}</span></span>
              <ArrowUpRight className="h-4 w-4 shrink-0 rtl:-scale-x-100" style={{ color: 'var(--muted)' }} />
            </Link>
          ))}
        </div>
      </section>
    </div>
  )
}
