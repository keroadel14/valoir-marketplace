import { useMemo, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, Banknote, CheckCircle2, ClipboardList, Receipt, ShieldAlert, ShoppingBag, Store, Users, Wallet } from 'lucide-react'
import { adminApi } from '@/api/admin'
import { getErrorMessage } from '@/api/client'
import { useI18n } from '@/i18n'
import { localizeStatus, statusKey } from '@/utils/status'
import { PageHeader, Panel, KpiCard, EmptyBlock, StatusBadge } from '@/components/dashboard/ui'
import { DataTable, type Column } from '@/components/dashboard/DataTable'
import { ReasonDialog } from '@/components/dashboard/ReasonDialog'
import { BarChart } from '@/components/charts/BarChart'
import type { BoutiqueListItem, ProductListItem } from '@/types'

const money = (n: number) => `$${Number(n || 0).toLocaleString()}`
const dateOf = (iso?: string | null, lang = 'en') => (iso ? new Date(iso).toLocaleDateString(lang, { year: 'numeric', month: 'short', day: 'numeric' }) : '—')
const short = (id?: string | null) => (id ? `${id.slice(0, 8)}…` : '—')

function useCopy() {
  const { lang } = useI18n()
  const ar = lang === 'ar'
  return { lang, ar, c: (en: string, arText: string) => (ar ? arText : en) }
}

function ErrorLine({ error }: { error: unknown }) {
  const { c } = useCopy()
  return (
    <div role="alert" className="flex items-start gap-2 rounded-xl border p-3.5 text-sm" style={{ borderColor: 'color-mix(in srgb, var(--danger) 40%, transparent)', background: 'color-mix(in srgb, var(--danger) 10%, transparent)', color: 'var(--danger)' }}>
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      <div><p>{getErrorMessage(error)}</p><p className="mt-1 text-xs opacity-80">{c('Requires an Admin or SuperAdmin account and a running API.', 'يتطلب حساب مسؤول مع تشغيل الخادم.')}</p></div>
    </div>
  )
}

function Chips<T extends string | undefined>({ options, value, onChange }: { options: { key: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-2" role="group">
      {options.map((o) => (
        <button key={String(o.key)} type="button" aria-pressed={value === o.key} className={`chip ${value === o.key ? 'is-active' : ''}`} onClick={() => onChange(o.key)}>{o.label}</button>
      ))}
    </div>
  )
}

// ── Overview ─────────────────────────────────────────────────────────────
export function AdminOverviewPage() {
  const { t } = useI18n()
  const { c } = useCopy()
  const q = useQuery({ queryKey: ['admin-metrics'], queryFn: () => adminApi.metrics(), retry: 1 })
  const d = q.data
  const L = q.isLoading
  const top = (d?.topBoutiques ?? []).map((b) => ({ label: b.storeName.length > 12 ? `${b.storeName.slice(0, 11)}…` : b.storeName, value: b.gmv }))
  const totalBoutiques = (d?.boutiquesApproved ?? 0) + (d?.boutiquesPending ?? 0) + (d?.boutiquesSuspended ?? 0)
  const bars: [string, number, string][] = [
    [c('Approved', 'معتمد'), d?.boutiquesApproved ?? 0, 'var(--success)'],
    [c('Pending', 'قيد المراجعة'), d?.boutiquesPending ?? 0, 'var(--warning)'],
    [c('Suspended', 'موقوف'), d?.boutiquesSuspended ?? 0, 'var(--danger)'],
  ]
  return (
    <div className="space-y-6">
      <PageHeader title={c('Executive Dashboard', 'لوحة الإدارة التنفيذية')} subtitle={c('Platform performance at a glance.', 'نظرة سريعة على أداء المنصة.')} />
      {q.error ? <ErrorLine error={q.error} /> : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard loading={L} label={t.admin.gmv} value={money(d?.gmv ?? 0)} icon={<Banknote className="h-5 w-5" />} testId="adm-gmv" />
        <KpiCard loading={L} label={t.admin.commission} value={money(d?.netCommission ?? 0)} icon={<Wallet className="h-5 w-5" />} />
        <KpiCard loading={L} label={t.nav.orders} value={String(d?.totalOrders ?? 0)} icon={<ShoppingBag className="h-5 w-5" />} />
        <KpiCard loading={L} label={t.admin.pending} value={String(d?.boutiquesPending ?? 0)} icon={<Store className="h-5 w-5" />} hint={c('boutiques awaiting approval', 'متاجر بانتظار الموافقة')} />
        <KpiCard loading={L} label={c('Refunds', 'المبالغ المستردة')} value={money(d?.refundTotal ?? 0)} icon={<Receipt className="h-5 w-5" />} />
        <KpiCard loading={L} label={c('Open disputes', 'نزاعات مفتوحة')} value={String(d?.openDisputes ?? 0)} icon={<ShieldAlert className="h-5 w-5" />} />
        <KpiCard loading={L} label={c('Payout escrow', 'مستحقات قيد الضمان')} value={money(d?.pendingPayoutEscrowAmount ?? 0)} icon={<ClipboardList className="h-5 w-5" />} hint={`${d?.pendingPayoutEscrowCount ?? 0} ${c('payouts', 'دفعات')}`} />
        <KpiCard loading={L} label={c('Approved boutiques', 'متاجر معتمدة')} value={String(d?.boutiquesApproved ?? 0)} icon={<CheckCircle2 className="h-5 w-5" />} />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Panel className="xl:col-span-2" title={c('Top boutiques by GMV', 'أفضل المتاجر حسب المبيعات')}>
          {top.length > 0 ? <BarChart data={top} format={money} ariaLabel={c('Top boutiques by gross merchandise value', 'أفضل المتاجر حسب إجمالي المبيعات')} /> : (
            <EmptyBlock icon={<Store className="h-6 w-6" />} title={c('No sales yet', 'لا توجد مبيعات بعد')} text={c('Top boutiques appear once orders are paid.', 'تظهر أفضل المتاجر عند دفع الطلبات.')} />
          )}
        </Panel>
        <Panel title={c('Boutique status', 'حالة المتاجر')}>
          <div className="space-y-4">
            {bars.map(([label, n, color]) => (
              <div key={label}>
                <div className="mb-1.5 flex justify-between text-sm"><span>{label}</span><span className="font-bold">{n}</span></div>
                <div className="h-2 overflow-hidden rounded-full" style={{ background: 'var(--surface-2)' }}>
                  <div className="h-full rounded-full" style={{ width: totalBoutiques ? `${(n / totalBoutiques) * 100}%` : '0%', background: color }} />
                </div>
              </div>
            ))}
            {totalBoutiques === 0 && !L && <p className="text-sm" style={{ color: 'var(--muted)' }}>{c('No boutiques registered yet.', 'لا توجد متاجر مسجلة بعد.')}</p>}
          </div>
        </Panel>
      </div>

      {top.length > 0 && (
        <Panel bodyClassName="!p-0" title={c('Leaderboard', 'ترتيب المتاجر')}>
          <ul className="divide-y divide-[var(--border)]">
            {d!.topBoutiques.map((b, i) => (
              <li key={b.boutiqueId} className="flex items-center justify-between gap-4 px-5 py-3.5 text-sm">
                <span className="flex items-center gap-3"><span className="grid h-7 w-7 place-items-center rounded-full text-xs font-extrabold" style={{ background: 'var(--accent-soft)', color: 'var(--accent-strong)' }}>{i + 1}</span>{b.storeName}</span>
                <span style={{ color: 'var(--muted)' }}><b style={{ color: 'var(--text)' }}>{money(b.gmv)}</b> · {b.orderCount} {c('orders', 'طلب')}</span>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  )
}

// ── Boutiques ────────────────────────────────────────────────────────────
type BoutiqueAction = { kind: 'suspend' | 'reject'; b: BoutiqueListItem }
export function AdminBoutiquesPage() {
  const { t } = useI18n()
  const { lang, c } = useCopy()
  const qc = useQueryClient()
  const [params] = useSearchParams()
  const [status, setStatus] = useState<string | undefined>('Pending')
  const [dialog, setDialog] = useState<BoutiqueAction | null>(null)
  const q = useQuery({ queryKey: ['admin-boutiques', status], queryFn: () => adminApi.boutiques({ status, page: 1, pageSize: 100 }), retry: 1 })
  const done = () => { setDialog(null); void qc.invalidateQueries({ queryKey: ['admin-boutiques'] }); void qc.invalidateQueries({ queryKey: ['admin-metrics'] }) }
  const approve = useMutation({ mutationFn: (id: string) => adminApi.approveBoutique(id), onSuccess: done })
  const reinstate = useMutation({ mutationFn: (id: string) => adminApi.reinstateBoutique(id), onSuccess: done })
  const withReason = useMutation({
    mutationFn: ({ a, reason }: { a: BoutiqueAction; reason: string }) => (a.kind === 'suspend' ? adminApi.suspendBoutique(a.b.id, reason) : adminApi.rejectBoutique(a.b.id, reason)),
    onSuccess: done,
  })
  const rows = q.data?.items ?? []
  const columns: Column<BoutiqueListItem>[] = [
    { key: 'store', header: c('Store', 'المتجر'), sortValue: (b) => b.storeName, render: (b) => (<div><p className="font-semibold">{b.storeName}</p><p className="text-xs" style={{ color: 'var(--muted)' }}>{b.slug}{b.ownerEmail ? ` · ${b.ownerEmail}` : ''}</p></div>) },
    { key: 'status', header: c('Status', 'الحالة'), sortValue: (b) => b.status, render: (b) => <StatusBadge status={b.status} /> },
    { key: 'rate', header: c('Commission', 'العمولة'), sortValue: (b) => b.commissionRate, render: (b) => `${(b.commissionRate * 100).toFixed(1)}%` },
    { key: 'date', header: c('Applied', 'تاريخ التقديم'), sortValue: (b) => Date.parse(b.createdAt), render: (b) => dateOf(b.createdAt, lang) },
    {
      key: 'act', header: '', render: (b) => (
        <div className="flex justify-end gap-2">
          {b.status === 'Pending' && (<>
            <button type="button" className="btn-gold px-3.5 py-1.5 text-xs" disabled={approve.isPending} onClick={() => approve.mutate(b.id)}>{t.admin.approve}</button>
            <button type="button" className="btn-outline px-3.5 py-1.5 text-xs" onClick={() => setDialog({ kind: 'reject', b })}>{c('Reject', 'رفض')}</button>
          </>)}
          {b.status === 'Approved' && <button type="button" className="btn-outline px-3.5 py-1.5 text-xs" onClick={() => setDialog({ kind: 'suspend', b })}>{t.admin.suspend}</button>}
          {b.status === 'Suspended' && <button type="button" className="btn-outline px-3.5 py-1.5 text-xs" disabled={reinstate.isPending} onClick={() => reinstate.mutate(b.id)}>{c('Reinstate', 'إعادة التفعيل')}</button>}
        </div>
      ),
    },
  ]
  return (
    <div className="space-y-6">
      <PageHeader title={c('Boutique Approval', 'اعتماد المتاجر')} subtitle={c('Review new boutiques and manage existing ones.', 'راجع المتاجر الجديدة وأدر المتاجر الحالية.')} />
      {q.error ? <ErrorLine error={q.error} /> : null}
      {(approve.error || reinstate.error) ? <ErrorLine error={approve.error || reinstate.error} /> : null}
      <Chips value={status} onChange={setStatus} options={[
        { key: 'Pending', label: c('Pending', 'قيد الانتظار') }, { key: 'Approved', label: c('Approved', 'معتمد') },
        { key: 'Suspended', label: c('Suspended', 'موقوف') }, { key: undefined, label: c('All', 'الكل') }]} />
      <Panel bodyClassName="!p-0">
        <DataTable rows={rows} columns={columns} rowKey={(b) => b.id} loading={q.isLoading} pageSize={10} initialQuery={params.get('q') ?? ''}
          searchText={(b) => `${b.storeName} ${b.slug} ${b.ownerEmail ?? ''}`} searchPlaceholder={c('Search boutiques…', 'ابحث في المتاجر…')}
          emptyTitle={c('No boutiques here', 'لا توجد متاجر')} emptyText={c('Nothing matches this status.', 'لا شيء يطابق هذه الحالة.')} />
      </Panel>
      {dialog && (
        <ReasonDialog title={dialog.kind === 'suspend' ? c('Suspend boutique', 'إيقاف المتجر') : c('Reject boutique', 'رفض المتجر')} description={dialog.b.storeName}
          confirmLabel={dialog.kind === 'suspend' ? t.admin.suspend : c('Reject', 'رفض')} busy={withReason.isPending} error={withReason.error ? getErrorMessage(withReason.error) : undefined}
          onClose={() => setDialog(null)} onConfirm={(reason) => withReason.mutate({ a: dialog, reason })} />
      )}
    </div>
  )
}

// ── Products ─────────────────────────────────────────────────────────────
export function AdminProductsPage() {
  const { lang, c } = useCopy()
  const qc = useQueryClient()
  const [params] = useSearchParams()
  const [unlist, setUnlist] = useState<ProductListItem | null>(null)
  const q = useQuery({ queryKey: ['admin-products'], queryFn: () => adminApi.products({ page: 1, pageSize: 100 }), retry: 1 })
  const refresh = () => { setUnlist(null); void qc.invalidateQueries({ queryKey: ['admin-products'] }) }
  const feature = useMutation({ mutationFn: (p: ProductListItem) => adminApi.featureProduct(p.id, !p.isFeatured), onSuccess: refresh })
  const unlistM = useMutation({ mutationFn: ({ p, reason }: { p: ProductListItem; reason: string }) => adminApi.unlistProduct(p.id, reason), onSuccess: refresh })
  const columns: Column<ProductListItem>[] = [
    { key: 'title', header: c('Product', 'المنتج'), sortValue: (p) => p.title, render: (p) => (<div><p className="font-semibold">{p.title}</p><p className="font-mono text-[11px]" style={{ color: 'var(--muted)' }}>{p.slug}</p></div>) },
    { key: 'price', header: c('Price', 'السعر'), sortValue: (p) => p.basePrice, render: (p) => <span className="font-semibold">{money(p.basePrice)}</span> },
    { key: 'status', header: c('Status', 'الحالة'), sortValue: (p) => p.status, render: (p) => (<span className="flex flex-wrap items-center gap-1.5"><StatusBadge status={p.status} />{p.isFeatured && <span className="badge badge-info">{c('Featured', 'مميز')}</span>}</span>) },
    { key: 'date', header: c('Added', 'أضيف'), sortValue: (p) => Date.parse(p.createdAt), render: (p) => dateOf(p.createdAt, lang) },
    {
      key: 'act', header: '', render: (p) => (
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-outline px-3.5 py-1.5 text-xs" disabled={feature.isPending} onClick={() => feature.mutate(p)}>{p.isFeatured ? c('Unfeature', 'إلغاء التمييز') : c('Feature', 'تمييز')}</button>
          {p.status === 'Published' && <button type="button" className="btn-outline px-3.5 py-1.5 text-xs" onClick={() => setUnlist(p)}>{c('Unlist', 'إخفاء')}</button>}
        </div>
      ),
    },
  ]
  return (
    <div className="space-y-6">
      <PageHeader title={c('Products', 'المنتجات')} subtitle={c('Feature pieces on the storefront or unlist them with a reason.', 'ميّز القطع في المتجر أو أخفِها مع ذكر السبب.')} />
      {q.error ? <ErrorLine error={q.error} /> : null}
      {feature.error ? <ErrorLine error={feature.error} /> : null}
      <Panel bodyClassName="!p-0">
        <DataTable rows={q.data?.items ?? []} columns={columns} rowKey={(p) => p.id} loading={q.isLoading} pageSize={10} initialQuery={params.get('q') ?? ''}
          searchText={(p) => `${p.title} ${p.slug}`} searchPlaceholder={c('Search products…', 'ابحث في المنتجات…')}
          emptyTitle={c('No products yet', 'لا توجد منتجات بعد')} />
      </Panel>
      {unlist && (
        <ReasonDialog title={c('Unlist product', 'إخفاء المنتج')} description={unlist.title} confirmLabel={c('Unlist', 'إخفاء')} busy={unlistM.isPending}
          error={unlistM.error ? getErrorMessage(unlistM.error) : undefined} onClose={() => setUnlist(null)} onConfirm={(reason) => unlistM.mutate({ p: unlist, reason })} />
      )}
    </div>
  )
}

// ── Orders ───────────────────────────────────────────────────────────────
interface AdminOrderItem { id: string; orderNumber: string; buyerId: string; totalAmount: number; status: string; createdAt: string; paidAt?: string | null; vendorOrderCount?: number }
export function AdminOrdersPage() {
  const { lang, c } = useCopy()
  const [status, setStatus] = useState<string>('All')
  const q = useQuery({
    queryKey: ['admin-orders', status],
    queryFn: async () => (await adminApi.orders(status === 'All' ? {} : { status })) as { items: AdminOrderItem[]; totalCount: number },
    retry: 1,
  })
  const columns: Column<AdminOrderItem>[] = [
    { key: 'no', header: c('Order', 'الطلب'), sortValue: (o) => o.orderNumber, render: (o) => <span className="font-mono text-xs font-semibold">{o.orderNumber}</span> },
    { key: 'buyer', header: c('Buyer', 'المشتري'), render: (o) => <span className="font-mono text-xs" style={{ color: 'var(--muted)' }}>{short(o.buyerId)}</span> },
    { key: 'date', header: c('Date', 'التاريخ'), sortValue: (o) => Date.parse(o.createdAt), render: (o) => dateOf(o.createdAt, lang) },
    { key: 'vo', header: c('Shipments', 'الشحنات'), sortValue: (o) => o.vendorOrderCount ?? 0, render: (o) => o.vendorOrderCount ?? '—' },
    { key: 'amt', header: c('Total', 'الإجمالي'), sortValue: (o) => o.totalAmount, render: (o) => <span className="font-semibold">{money(o.totalAmount)}</span> },
    { key: 'st', header: c('Status', 'الحالة'), sortValue: (o) => o.status, render: (o) => <StatusBadge status={o.status} /> },
  ]
  return (
    <div className="space-y-6">
      <PageHeader title={c('Orders Management', 'إدارة الطلبات')} subtitle={c('Every order placed on the platform.', 'كل الطلبات على المنصة.')} />
      {q.error ? <ErrorLine error={q.error} /> : null}
      <Chips value={status} onChange={setStatus} options={['All', 'PendingPayment', 'Paid', 'Dispatched', 'Delivered', 'Cancelled', 'Refunded'].map((k) => ({ key: k, label: k === 'All' ? c('All', 'الكل') : localizeStatus(k, lang) }))} />
      <Panel bodyClassName="!p-0">
        <DataTable rows={q.data?.items ?? []} columns={columns} rowKey={(o) => o.id} loading={q.isLoading} pageSize={10} initialSort={{ key: 'date', dir: 'desc' }}
          searchText={(o) => `${o.orderNumber} ${o.buyerId}`} searchPlaceholder={c('Search by order number…', 'ابحث برقم الطلب…')} emptyTitle={c('No orders found', 'لا توجد طلبات')} />
      </Panel>
    </div>
  )
}

// ── Users ────────────────────────────────────────────────────────────────
interface AdminUserItem { id: string; email: string; fullName?: string | null; roles: string[]; accountStatus: string; createdAt: string }
export function AdminUsersPage() {
  const { lang, c } = useCopy()
  const qc = useQueryClient()
  const [role, setRole] = useState<string>('All')
  const [suspend, setSuspend] = useState<AdminUserItem | null>(null)
  const q = useQuery({
    queryKey: ['admin-users', role],
    queryFn: async () => (await adminApi.users(role === 'All' ? {} : { role })) as { items: AdminUserItem[]; totalCount: number },
    retry: 1,
  })
  const refresh = () => { setSuspend(null); void qc.invalidateQueries({ queryKey: ['admin-users'] }) }
  const reactivate = useMutation({ mutationFn: (u: AdminUserItem) => adminApi.reactivateUser(u.id), onSuccess: refresh })
  const suspendM = useMutation({ mutationFn: ({ u, reason }: { u: AdminUserItem; reason: string }) => adminApi.suspendUser(u.id, reason), onSuccess: refresh })
  const columns: Column<AdminUserItem>[] = [
    { key: 'user', header: c('User', 'المستخدم'), sortValue: (u) => u.fullName || u.email, render: (u) => (<div><p className="font-semibold">{u.fullName || '—'}</p><p className="text-xs" style={{ color: 'var(--muted)' }}>{u.email}</p></div>) },
    { key: 'roles', header: c('Role', 'الدور'), render: (u) => <span className="flex flex-wrap gap-1.5">{u.roles?.map((r) => <span key={r} className="badge badge-neutral">{r}</span>)}</span> },
    { key: 'st', header: c('Status', 'الحالة'), sortValue: (u) => u.accountStatus, render: (u) => <StatusBadge status={u.accountStatus} /> },
    { key: 'date', header: c('Joined', 'انضم'), sortValue: (u) => Date.parse(u.createdAt), render: (u) => dateOf(u.createdAt, lang) },
    {
      key: 'act', header: '', render: (u) => (
        <div className="flex justify-end">
          {statusKey(u.accountStatus) === 'suspended'
            ? <button type="button" className="btn-outline px-3.5 py-1.5 text-xs" disabled={reactivate.isPending} onClick={() => reactivate.mutate(u)}>{c('Reactivate', 'إعادة التفعيل')}</button>
            : <button type="button" className="btn-outline px-3.5 py-1.5 text-xs" onClick={() => setSuspend(u)}>{c('Suspend', 'إيقاف')}</button>}
        </div>
      ),
    },
  ]
  return (
    <div className="space-y-6">
      <PageHeader title={c('Users & Sellers', 'المستخدمون والبائعون')} subtitle={c('Manage accounts across the platform.', 'أدر الحسابات على المنصة.')} />
      {q.error ? <ErrorLine error={q.error} /> : null}
      {reactivate.error ? <ErrorLine error={reactivate.error} /> : null}
      <Chips value={role} onChange={setRole} options={['All', 'Buyer', 'Vendor', 'Admin'].map((k) => ({ key: k, label: k === 'All' ? c('All', 'الكل') : k }))} />
      <Panel bodyClassName="!p-0">
        <DataTable rows={q.data?.items ?? []} columns={columns} rowKey={(u) => u.id} loading={q.isLoading} pageSize={10}
          searchText={(u) => `${u.email} ${u.fullName ?? ''}`} searchPlaceholder={c('Search by name or email…', 'ابحث بالاسم أو البريد…')} emptyTitle={c('No users found', 'لا يوجد مستخدمون')} />
      </Panel>
      {suspend && (
        <ReasonDialog title={c('Suspend account', 'إيقاف الحساب')} description={suspend.email} confirmLabel={c('Suspend', 'إيقاف')} busy={suspendM.isPending}
          error={suspendM.error ? getErrorMessage(suspendM.error) : undefined} onClose={() => setSuspend(null)} onConfirm={(reason) => suspendM.mutate({ u: suspend, reason })} />
      )}
    </div>
  )
}

// ── Disputes (read-only: the API has no resolve endpoint yet) ────────────
interface AdminDisputeItem { id: string; vendorOrderId: string; boutiqueId: string; buyerId: string; reason: string; status: string; createdAt: string }
export function AdminDisputesPage() {
  const { lang, c } = useCopy()
  const [status, setStatus] = useState<string>('All')
  const q = useQuery({
    queryKey: ['admin-disputes', status],
    queryFn: async () => (await adminApi.disputes(status === 'All' ? {} : { status })) as { items: AdminDisputeItem[]; totalCount: number },
    retry: 1,
  })
  const columns: Column<AdminDisputeItem>[] = [
    { key: 'id', header: c('Dispute', 'النزاع'), render: (d) => <span className="font-mono text-xs">{short(d.id)}</span> },
    { key: 'reason', header: c('Reason', 'السبب'), render: (d) => <span className="line-clamp-2 max-w-xs">{d.reason}</span> },
    { key: 'vo', header: c('Shipment', 'الشحنة'), render: (d) => <span className="font-mono text-xs" style={{ color: 'var(--muted)' }}>{short(d.vendorOrderId)}</span> },
    { key: 'date', header: c('Opened', 'فُتح'), sortValue: (d) => Date.parse(d.createdAt), render: (d) => dateOf(d.createdAt, lang) },
    { key: 'st', header: c('Status', 'الحالة'), sortValue: (d) => d.status, render: (d) => <StatusBadge status={d.status} /> },
  ]
  return (
    <div className="space-y-6">
      <PageHeader title={c('Disputes & Claims', 'النزاعات والمطالبات')} subtitle={c('Resolution center for order refunds, returns and merchant claims.', 'مركز حل مطالبات الاسترداد والمرتجعات.')} />
      <p className="text-xs font-medium" style={{ color: 'var(--warning)' }} data-testid="disputes-readonly-note">
        {c('Read-only: resolving or rejecting a dispute is not available through the API yet.', 'للعرض فقط: حل النزاعات أو رفضها غير متاح عبر الـ API حالياً.')}
      </p>
      {q.error ? <ErrorLine error={q.error} /> : null}
      <Chips value={status} onChange={setStatus} options={['All', 'Open', 'VendorReview', 'EscalatedToAdmin', 'ResolvedApproved', 'ResolvedRejected', 'Closed'].map((k) => ({ key: k, label: k === 'All' ? c('All', 'الكل') : localizeStatus(k, lang) }))} />
      <Panel bodyClassName="!p-0">
        <DataTable rows={q.data?.items ?? []} columns={columns} rowKey={(d) => d.id} loading={q.isLoading} pageSize={10} initialSort={{ key: 'date', dir: 'desc' }}
          searchText={(d) => `${d.reason} ${d.id}`} emptyTitle={c('No disputes', 'لا توجد نزاعات')} emptyText={c('Open disputes will be listed here.', 'ستظهر النزاعات المفتوحة هنا.')} />
      </Panel>
    </div>
  )
}

// ── Audit log ────────────────────────────────────────────────────────────
interface AdminAuditItem { id: string; adminUserId: string; action: string; targetType?: string | null; targetId?: string | null; reason?: string | null; ipAddress?: string | null; occurredAt: string }
export function AdminAuditPage() {
  const { lang, c } = useCopy()
  const q = useQuery({
    queryKey: ['admin-audit-log'],
    queryFn: async () => (await adminApi.audit({ page: 1, pageSize: 100 })) as { items: AdminAuditItem[]; totalCount: number },
    retry: 1,
  })
  const columns: Column<AdminAuditItem>[] = [
    { key: 'time', header: c('Timestamp', 'التوقيت'), sortValue: (l) => Date.parse(l.occurredAt), render: (l) => <span className="whitespace-nowrap text-xs" style={{ color: 'var(--muted)' }}>{l.occurredAt ? new Date(l.occurredAt).toLocaleString(lang) : '—'}</span> },
    { key: 'admin', header: c('Admin', 'المسؤول'), render: (l) => <span className="font-mono text-xs" style={{ color: 'var(--muted)' }}>{short(l.adminUserId)}</span> },
    { key: 'action', header: c('Action', 'الإجراء'), sortValue: (l) => l.action, render: (l) => <span className="badge badge-info font-mono">{l.action}</span> },
    { key: 'target', header: c('Target', 'الهدف'), render: (l) => (l.targetType ? `${l.targetType} (${short(l.targetId)})` : '—') },
    { key: 'reason', header: c('Reason', 'السبب'), render: (l) => l.reason || '—' },
    { key: 'ip', header: 'IP', render: (l) => <span className="font-mono text-xs" style={{ color: 'var(--muted)' }}>{l.ipAddress || '—'}</span> },
  ]
  return (
    <div className="space-y-6">
      <PageHeader title={c('System Audit Log', 'سجل تدقيق النظام')} subtitle={c('Security record of administrative actions, approvals and overrides.', 'سجل أمني للإجراءات الإدارية والموافقات.')} />
      {q.error ? <ErrorLine error={q.error} /> : null}
      <Panel bodyClassName="!p-0">
        <DataTable rows={q.data?.items ?? []} columns={columns} rowKey={(l) => l.id} loading={q.isLoading} pageSize={12} initialSort={{ key: 'time', dir: 'desc' }}
          searchText={(l) => `${l.action} ${l.targetType ?? ''} ${l.reason ?? ''}`} emptyTitle={c('No administrative actions recorded', 'لا توجد إجراءات إدارية مسجلة')} />
      </Panel>
    </div>
  )
}

export function AdminPlaceholder({ title }: { title: string }) {
  const { c } = useCopy()
  return <EmptyBlock icon={<Users className="h-6 w-6" />} title={title} text={c('This section is not available yet.', 'هذا القسم غير متاح بعد.')} />
}

export type { ReactNode }