import { useState, useMemo, FormEvent } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/stores/auth'
import { useI18n } from '@/i18n'
import { getErrorMessage } from '@/api/client'
import { localizeStatus } from '@/utils/status'
import {
  sellerApi,
  computeSellerStats,
  type SellerOrderItem,
  type SellerProductItem,
} from '@/api/seller'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Spinner } from '@/components/ui/Spinner'
import { PageHeader, Panel, KpiCard, Skeleton, EmptyBlock, StatusBadge, RangeSelect, type RangeKey } from '@/components/dashboard/ui'
import { DataTable, type Column } from '@/components/dashboard/DataTable'
import { AreaChart } from '@/components/charts/AreaChart'
import { inRange, inPreviousRange, pctChange, sumPaid, bucketSales } from '@/utils/sellerAnalytics'
import {
  Package,
  Plus,
  ShoppingBag,
  Search,
  CheckCircle2,
  AlertCircle,
  Truck,
  Eye,
  DollarSign,
  Sparkles,
  Star,
  X,
  ArrowRight,
} from 'lucide-react'

export type { SellerProductItem as SellerProduct, SellerOrderItem as SellerOrder }

const money = (n: number) => `$${Number(n || 0).toLocaleString()}`
const shortDate = (iso?: string, locale?: string) => (iso ? new Date(iso).toLocaleDateString(locale, { year: 'numeric', month: 'short', day: 'numeric' }) : '—')

function ErrorBox({ error, onRetry, lang }: { error: unknown; onRetry?: () => void; lang: string }) {
  return (
    <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border p-3.5 text-sm"
      style={{ borderColor: 'color-mix(in srgb, var(--danger) 40%, transparent)', background: 'color-mix(in srgb, var(--danger) 10%, transparent)', color: 'var(--danger)' }}>
      <span className="flex items-center gap-2">
        <AlertCircle className="h-4 w-4 shrink-0" />
        <span>{getErrorMessage(error)}</span>
      </span>
      {onRetry && (
        <button type="button" onClick={onRetry} className="shrink-0 font-semibold underline">
          {lang === 'ar' ? 'إعادة المحاولة' : 'Retry'}
        </button>
      )}
    </div>
  )
}

// 1. Seller Overview — every number is computed from GET /seller/products and GET /seller/orders
export function SellerOverview() {
  const { lang } = useI18n()
  const isAr = lang === 'ar'
  const user = useAuth((s) => s.user)
  const [range, setRange] = useState<RangeKey>('30')
  const products = useQuery({ queryKey: ['seller-products'], queryFn: sellerApi.listProducts, enabled: !!user })
  const orders = useQuery({ queryKey: ['seller-orders'], queryFn: sellerApi.listOrders, enabled: !!user })
  // Rating and best sellers come from GET /seller/stats; they are optional, so a failure here never blocks the page.
  const remoteStats = useQuery({ queryKey: ['seller-stats'], queryFn: () => sellerApi.stats(), enabled: !!user, retry: false })

  const view = useMemo(() => {
    if (!products.data || !orders.data) return null
    const now = new Date()
    const all = orders.data.items
    const cur = inRange(all, range, now)
    const prev = inPreviousRange(all, range, now)
    const stats = computeSellerStats(products.data.items, cur)
    const allTime = computeSellerStats(products.data.items, all)
    return {
      stats,
      toFulfill: allTime.toFulfill, // work waiting for the seller, regardless of the filter
      salesDelta: pctChange(sumPaid(cur), sumPaid(prev)),
      chart: bucketSales(all, range, now, lang),
      recent: [...cur].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
      orderCount: cur.length,
    }
  }, [products.data, orders.data, range, lang])

  if (!user) return <Navigate to="/login" replace />

  const loading = products.isLoading || orders.isLoading
  const error = products.error || orders.error
  const truncated = !!(products.data?.truncated || orders.data?.truncated)
  const approved = (user.boutiqueStatus ?? '').toLowerCase() === 'approved'
  const dash = '—'
  const stats = view?.stats

  const columns: Column<SellerOrderItem>[] = [
    { key: 'no', header: isAr ? 'رقم الطلب' : 'Order #', render: (o) => <span className="font-mono text-[12px] font-semibold">{o.orderNumber}</span>, sortValue: (o) => o.orderNumber },
    { key: 'date', header: isAr ? 'التاريخ' : 'Date', render: (o) => shortDate(o.createdAt, lang), sortValue: (o) => Date.parse(o.createdAt) },
    { key: 'amt', header: isAr ? 'المبلغ' : 'Amount', render: (o) => <span className="font-semibold">{money(o.subtotal)}</span>, sortValue: (o) => o.subtotal },
    { key: 'st', header: isAr ? 'الحالة' : 'Status', render: (o) => <StatusBadge status={o.status} />, sortValue: (o) => o.status },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title={isAr ? 'نظرة عامة على المتجر' : 'Seller Overview'}
        subtitle={isAr ? `مرحباً ${user.fullName || ''}، هذا أداء متجرك.` : `Welcome back, ${user.fullName || 'Maison'}. Here is how your store is performing.`}
        actions={
          <>
            <RangeSelect value={range} onChange={setRange} />
            <Link to="/seller/products" className="btn-gold px-4 py-2.5 text-[13px]"><Plus className="h-4 w-4" />{isAr ? 'إضافة منتج' : 'Add product'}</Link>
          </>
        }
      />

      {!approved && (
        <div role="status" className="rounded-xl border p-3.5 text-sm" style={{ borderColor: 'color-mix(in srgb, var(--warning) 45%, transparent)', background: 'color-mix(in srgb, var(--warning) 12%, transparent)', color: 'var(--warning)' }}>
          {isAr ? 'لا يمكن نشر المنتجات قبل اعتماد البوتيك من الإدارة.' : 'Your boutique must be approved by the platform before you can publish products.'}
        </div>
      )}

      {error ? <ErrorBox error={error} lang={lang} onRetry={() => { void products.refetch(); void orders.refetch() }} /> : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard testId="kpi-gross" loading={loading} label={isAr ? 'إجمالي المبيعات' : 'Gross Volume'} icon={<DollarSign className="h-5 w-5" />}
          value={stats ? money(stats.grossVolume) : dash} delta={range === 'all' ? null : view?.salesDelta}
          hint={stats ? `${stats.paidOrders} ${isAr ? 'طلب مدفوع' : 'paid orders'}` : undefined} />
        <KpiCard testId="kpi-active" loading={loading} label={isAr ? 'القطع المعروضة' : 'Active Pieces'} icon={<Package className="h-5 w-5" />}
          value={stats ? String(stats.publishedProducts) : dash}
          hint={stats ? `${stats.totalProducts} ${isAr ? 'إجمالي القطع' : 'total pieces'}` : undefined} />
        <KpiCard testId="kpi-tofulfill" loading={loading} label={isAr ? 'طلبات تنتظر الشحن' : 'Orders To Fulfill'} icon={<Truck className="h-5 w-5" />}
          value={view ? String(view.toFulfill) : dash}
          hint={view && view.toFulfill > 0 ? (isAr ? 'تحتاج لتحديث بوليصة الشحن' : 'Require carrier tracking') : undefined} />
        <KpiCard testId="kpi-rate" loading={loading} label={isAr ? 'نسبة الامتثال' : 'Fulfillment Rate'} icon={<CheckCircle2 className="h-5 w-5" />}
          value={stats && stats.fulfillmentRate !== null ? `${stats.fulfillmentRate}%` : dash}
          hint={stats && stats.fulfillmentRate === null ? (isAr ? 'لا توجد طلبات مدفوعة بعد' : 'No paid orders yet') : undefined} />
      </div>

      {truncated && (
        <p className="text-xs" style={{ color: 'var(--muted)' }}>
          {isAr ? 'تم احتساب أحدث السجلات فقط (الحد الأقصى للعرض).' : 'Figures are based on the most recent records only (display limit reached).'}
        </p>
      )}

      <div className="grid gap-6 xl:grid-cols-3">
        <Panel className="xl:col-span-2" title={isAr ? 'تحليلات المبيعات' : 'Sales Analytics'}
          action={view && <span className="text-xs font-medium" style={{ color: 'var(--muted)' }}>{money(sumPaid(inRange(orders.data?.items ?? [], range)))}</span>}>
          {loading ? <Skeleton className="h-[260px] w-full" /> : view && view.chart.length > 0 && view.stats.grossVolume > 0 ? (
            <AreaChart data={view.chart} format={money} ariaLabel={isAr ? 'مبيعات البوتيك عبر الزمن' : 'Boutique sales over time'} />
          ) : (
            <EmptyBlock icon={<DollarSign className="h-6 w-6" />} title={isAr ? 'لا توجد مبيعات في هذه الفترة' : 'No sales in this period'} text={isAr ? 'ستظهر المبيعات هنا عند وصول أول طلب مدفوع.' : 'Sales will appear here once your first paid order arrives.'} />
          )}
        </Panel>

        <Panel title={isAr ? 'إجراءات سريعة' : 'Quick Actions'}>
          <div className="flex flex-col gap-2.5">
            {[
              { to: '/seller/products', icon: Plus, label: isAr ? 'إضافة منتج جديد' : 'Add Product' },
              { to: '/seller/orders', icon: ShoppingBag, label: isAr ? 'إدارة الطلبات والشحن' : 'Manage Orders' },
              { to: '/seller/products', icon: Eye, label: isAr ? 'إدارة الكتالوج' : 'Catalog Management' },
              { to: '/seller/store', icon: Sparkles, label: isAr ? 'ملف البوتيك' : 'Boutique Profile' },
            ].map((a) => (
              <Link key={a.label} to={a.to} className="flex items-center justify-between rounded-xl border p-3 text-sm font-medium transition hover:border-[color:var(--gold)]" style={{ borderColor: 'var(--border)' }}>
                <span className="flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-lg" style={{ background: 'var(--accent-soft)', color: 'var(--accent-strong)' }}><a.icon className="h-4 w-4" /></span>{a.label}</span>
                <ArrowRight className="h-4 w-4 rtl:rotate-180" style={{ color: 'var(--muted)' }} />
              </Link>
            ))}
          </div>
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Panel className="xl:col-span-2" bodyClassName="!p-0" title={isAr ? 'أحدث الطلبات' : 'Recent Orders'}
          action={<Link to="/seller/orders" className="text-xs font-semibold" style={{ color: 'var(--accent-strong)' }}>{isAr ? 'عرض الكل' : 'View all'} →</Link>}>
          <DataTable
            rows={view?.recent ?? []} columns={columns} rowKey={(o) => o.vendorOrderId} loading={loading} pageSize={5}
            initialSort={{ key: 'date', dir: 'desc' }}
            emptyTitle={isAr ? 'لا توجد طلبات في هذه الفترة' : 'No orders in this period'}
            emptyText={isAr ? 'عندما يطلب العملاء منتجاتك ستظهر الطلبات هنا.' : 'When customers order your pieces, the orders will show up here.'} />
        </Panel>

        <div className="space-y-6">
          <Panel title={isAr ? 'حالة حساب البوتيك' : 'Atelier Accreditation Status'}>
            <div className="space-y-3 text-sm">
              {[
                ['Boutique ID', <span key="i" className="font-mono text-xs">{user.boutiqueId || dash}</span>],
                [isAr ? 'حالة الاعتماد' : 'Verification', user.boutiqueStatus ? <StatusBadge key="s" status={user.boutiqueStatus} /> : <span key="s">{dash}</span>],
                [isAr ? 'تقييم المتجر' : 'Store rating', remoteStats.data?.averageRating != null
                  ? <span key="r" className="inline-flex items-center gap-1 font-semibold" data-testid="store-rating"><Star className="h-3.5 w-3.5 fill-current" style={{ color: 'var(--gold)' }} />{remoteStats.data.averageRating.toFixed(1)} <span className="text-xs font-normal" style={{ color: 'var(--muted)' }}>({remoteStats.data.reviewCount})</span></span>
                  : <span key="r" className="text-xs" style={{ color: 'var(--muted)' }}>{remoteStats.isLoading ? '…' : (isAr ? 'لا توجد مراجعات بعد' : 'No reviews yet')}</span>],
                [isAr ? 'البريد الإلكتروني' : 'Account email', <span key="e" className="break-all text-xs">{user.email}</span>],
              ].map(([k, v], i) => (
                <div key={i} className="flex items-center justify-between gap-3 border-b pb-3 last:border-0 last:pb-0" style={{ borderColor: 'var(--border)' }}>
                  <span style={{ color: 'var(--muted)' }}>{k}</span>{v}
                </div>
              ))}
            </div>
          </Panel>

          <Panel title={isAr ? 'الأكثر مبيعاً' : 'Top products'}>
            {remoteStats.data && remoteStats.data.topProducts.length > 0 ? (
              <ol className="space-y-3" data-testid="top-products">
                {remoteStats.data.topProducts.map((p, i) => (
                  <li key={p.productId} className="flex items-center gap-3 text-sm">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-extrabold" style={{ background: 'var(--accent-soft)', color: 'var(--accent-strong)' }}>{i + 1}</span>
                    <Link to={`/product/${p.slug}`} className="min-w-0 flex-1 truncate font-medium hover:underline">{p.title}</Link>
                    <span className="shrink-0 text-end text-xs" style={{ color: 'var(--muted)' }}><b style={{ color: 'var(--text)' }}>{money(p.revenue)}</b> · {p.unitsSold} {isAr ? 'وحدة' : 'sold'}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm" style={{ color: 'var(--muted)' }}>{remoteStats.isLoading ? '…' : (isAr ? 'ستظهر منتجاتك الأكثر مبيعاً هنا.' : 'Your best sellers will appear here once orders are paid.')}</p>
            )}
          </Panel>
        </div>
      </div>
    </div>
  )
}

// 2. Seller Products — list comes from GET /seller/products, creation from POST /seller/products
const emptyForm = {
  title: '',
  slug: '',
  basePrice: '',
  description: '',
  sku: '',
  stockQuantity: '1',
  colorName: '',
  size: '',
  publish: true,
}

const statusStyle = (status: string) =>
  status === 'Published'
    ? 'bg-emerald-500/15 text-emerald-500'
    : status === 'Draft'
    ? 'bg-[var(--border)] text-[var(--muted)]'
    : status === 'Rejected' || status === 'Unlisted'
    ? 'bg-red-500/15 text-red-500'
    : 'bg-amber-500/15 text-amber-400'

export function SellerProducts() {
  const { lang } = useI18n()
  const [searchParams] = useSearchParams()
  const qc = useQueryClient()
  const [search, setSearch] = useState('')
  const [filterStatus, setFilterStatus] = useState<string>('all')
  const [modalOpen, setModalOpen] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [successToast, setSuccessToast] = useState('')
  const [form, setForm] = useState(emptyForm)
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false)

  const query = useQuery({ queryKey: ['seller-products'], queryFn: sellerApi.listProducts })
  const products = query.data?.items ?? []

  const create = useMutation({
    mutationFn: sellerApi.createProduct,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['seller-products'] })
      setSuccessToast(lang === 'ar' ? 'تمت إضافة القطعة بنجاح إلى كتالوج البوتيك' : 'Piece successfully added to catalog')
      setTimeout(() => setSuccessToast(''), 4000)
      setModalOpen(false)
      setForm(emptyForm)
      setSlugManuallyEdited(false)
    },
    onError: (err) => setErrorMsg(getErrorMessage(err)),
  })
  const submitting = create.isPending

  // Auto-slug generator
  const handleTitleChange = (val: string) => {
    setForm((prev) => {
      const updated = { ...prev, title: val }
      if (!slugManuallyEdited) {
        updated.slug = val
          .toLowerCase()
          .trim()
          .replace(/[^\w\s-]/g, '')
          .replace(/[\s_-]+/g, '-')
          .replace(/^-+|-+$/g, '')
      }
      return updated
    })
  }

  const handleCreateProduct = (e: FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    create.mutate({
      title: form.title.trim(),
      slug: form.slug.trim(),
      basePrice: parseFloat(form.basePrice) || 0,
      description: form.description.trim(),
      sku: form.sku.trim(),
      stockQuantity: parseInt(form.stockQuantity, 10) || 0,
      colorName: form.colorName.trim() || undefined,
      size: form.size.trim() || undefined,
      publish: form.publish,
    })
  }

  const filtered = useMemo(() => {
    const s = search.toLowerCase()
    return products.filter((p) => {
      const matchSearch = p.title.toLowerCase().includes(s) || p.slug.toLowerCase().includes(s)
      const matchStatus = filterStatus === 'all' || p.status.toLowerCase() === filterStatus
      return matchSearch && matchStatus
    })
  }, [products, search, filterStatus])

  const columns: Column<SellerProductItem>[] = [
    { key: 'title', header: lang === 'ar' ? 'القطعة' : 'Piece / Creation', sortValue: (p) => p.title, render: (p) => (<div><p className="font-semibold">{p.title}</p><p className="font-mono text-[11px]" style={{ color: 'var(--muted)' }}>{p.slug}</p></div>) },
    { key: 'price', header: lang === 'ar' ? 'السعر' : 'Price', sortValue: (p) => p.basePrice, render: (p) => <span className="font-semibold" style={{ color: 'var(--accent-strong)' }}>{money(p.basePrice)}</span> },
    { key: 'status', header: lang === 'ar' ? 'الحالة' : 'Status', sortValue: (p) => p.status, render: (p) => <StatusBadge status={p.status} /> },
    { key: 'date', header: lang === 'ar' ? 'تاريخ الإضافة' : 'Added', sortValue: (p) => Date.parse(p.createdAt), render: (p) => shortDate(p.createdAt, lang) },
    { key: 'act', header: '', render: (p) => (
      <div className="text-end">
        {p.status === 'Published'
          ? <Link to={`/product/${p.slug}`} className="inline-flex items-center gap-1 text-xs font-semibold" style={{ color: 'var(--accent-strong)' }} title={lang === 'ar' ? 'معاينة في المتجر' : 'View in Store'}><Eye className="h-3.5 w-3.5" />{lang === 'ar' ? 'معاينة' : 'View'}</Link>
          : <span style={{ color: 'var(--muted)' }}>—</span>}
      </div>
    ) },
  ]
  const byStatus = products.filter((p) => filterStatus === 'all' || p.status.toLowerCase() === filterStatus)

  return (
    <div className="space-y-6">
      {successToast && (
        <div role="status" className="flex items-center gap-2 rounded-xl border p-3.5 text-sm" style={{ borderColor: 'color-mix(in srgb, var(--success) 45%, transparent)', background: 'color-mix(in srgb, var(--success) 12%, transparent)', color: 'var(--success)' }}>
          <CheckCircle2 className="h-4 w-4 shrink-0" /><span>{successToast}</span>
        </div>
      )}

      <PageHeader
        title={lang === 'ar' ? 'كتالوج المنتجات' : 'Atelier Catalog'}
        subtitle={lang === 'ar' ? 'إدارة أسعار القطع ونشر الإبداعات في المتجر' : 'Add new creations, manage pricing and publish to the marketplace'}
        actions={
          <button type="button" onClick={() => { setErrorMsg(''); setModalOpen(true) }} className="btn-gold px-5 py-2.5 text-[13px]">
            <Plus className="h-4 w-4" /><span>{lang === 'ar' ? 'إضافة منتج جديد' : 'New Creation'}</span>
          </button>
        }
      />

      {query.error ? <ErrorBox error={query.error} lang={lang} onRetry={() => void query.refetch()} /> : null}

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label={lang === 'ar' ? 'تصفية الحالة' : 'Status filter'}>
        {['all', 'published', 'draft'].map((s) => (
          <button key={s} type="button" aria-pressed={filterStatus === s} onClick={() => setFilterStatus(s)} className={`chip capitalize ${filterStatus === s ? 'is-active' : ''}`}>{s}</button>
        ))}
      </div>

      <Panel bodyClassName="!p-0">
        <DataTable rows={byStatus} columns={columns} rowKey={(p) => p.id} loading={query.isLoading} pageSize={8} initialSort={{ key: 'date', dir: 'desc' }}
          initialQuery={searchParams.get('q') ?? ''} searchText={(p) => `${p.title} ${p.slug}`} searchPlaceholder={lang === 'ar' ? 'بحث بالاسم…' : 'Search by piece name...'}
          emptyTitle={lang === 'ar' ? 'لا توجد منتجات بعد' : 'No creations yet'}
          emptyText={lang === 'ar' ? 'أضف أول قطعة لتظهر في المتجر.' : 'Add your first creation and it will appear here.'}
          emptyAction={<button type="button" onClick={() => setModalOpen(true)} className="btn-gold px-5 py-2 text-sm"><Plus className="h-4 w-4" />{lang === 'ar' ? 'أضف أول قطعة لك الآن' : 'Add your first creation'}</button>} />
      </Panel>

      {/* LUXURY ADD PRODUCT MODAL */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm transition-opacity"
            onClick={() => setModalOpen(false)}
          />

          <div className="relative z-50 w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-sm border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8 shadow-2xl">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-4 mb-6">
              <div>
                <div className="flex items-center gap-2 text-champagne text-[10px] uppercase tracking-[0.25em] font-semibold">
                  <Sparkles className="h-3 w-3" />
                  <span>{lang === 'ar' ? 'إضافة قطعة حصرية' : 'New Creation Onboarding'}</span>
                </div>
                <h3 className="font-display text-xl text-[var(--text)] mt-1">
                  {lang === 'ar' ? 'بيانات ومواصفات المنتج الفاخر' : 'Product Details & Specifications'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 rounded-sm text-[var(--muted)] hover:text-[var(--text)] transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {errorMsg && (
              <div className="mb-4 rounded-sm border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-500 flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Product Form */}
            <form onSubmit={handleCreateProduct} className="space-y-4 text-xs">
              
              {/* Title & Slug */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block uppercase tracking-wider text-[11px] font-medium text-[var(--text)]">
                    {lang === 'ar' ? 'اسم القطعة الفاخرة *' : 'Creation Title *'}
                  </label>
                  <Input
                    required
                    placeholder="e.g. Royal Chronograph 41mm"
                    value={form.title}
                    onChange={(e) => handleTitleChange(e.target.value)}
                  />
                </div>

                <div>
                  <label className="mb-1 block uppercase tracking-wider text-[11px] font-medium text-[var(--text)]">
                    {lang === 'ar' ? 'رابط القطعة (Slug) *' : 'URL Slug *'}
                  </label>
                  <Input
                    required
                    pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
                    placeholder="royal-chronograph-41mm"
                    value={form.slug}
                    onChange={(e) => {
                      setSlugManuallyEdited(true)
                      setForm({ ...form, slug: e.target.value.toLowerCase() })
                    }}
                  />
                </div>
              </div>

              {/* Price & SKU & Stock */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="mb-1 block uppercase tracking-wider text-[11px] font-medium text-[var(--text)]">
                    {lang === 'ar' ? 'السعر (USD) *' : 'Base Price ($) *'}
                  </label>
                  <Input
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    placeholder="18500"
                    value={form.basePrice}
                    onChange={(e) => setForm({ ...form, basePrice: e.target.value })}
                  />
                </div>

                <div>
                  <label className="mb-1 block uppercase tracking-wider text-[11px] font-medium text-[var(--text)]">
                    {lang === 'ar' ? 'رمز التخزين (SKU) *' : 'SKU Code *'}
                  </label>
                  <Input
                    required
                    placeholder="RO-CHR-41"
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value.toUpperCase() })}
                  />
                </div>

                <div>
                  <label className="mb-1 block uppercase tracking-wider text-[11px] font-medium text-[var(--text)]">
                    {lang === 'ar' ? 'الكمية المتوفرة *' : 'Stock Quantity *'}
                  </label>
                  <Input
                    type="number"
                    min="0"
                    required
                    value={form.stockQuantity}
                    onChange={(e) => setForm({ ...form, stockQuantity: e.target.value })}
                  />
                </div>
              </div>

              {/* Material/Color & Size */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block uppercase tracking-wider text-[11px] font-medium text-[var(--text)]">
                    {lang === 'ar' ? 'اللون أو المعدن' : 'Color / Material'}
                  </label>
                  <Input
                    placeholder="Rose Gold / Noir"
                    value={form.colorName}
                    onChange={(e) => setForm({ ...form, colorName: e.target.value })}
                  />
                </div>

                <div>
                  <label className="mb-1 block uppercase tracking-wider text-[11px] font-medium text-[var(--text)]">
                    {lang === 'ar' ? 'المقاس / القياس' : 'Size / Dimensions'}
                  </label>
                  <Input
                    placeholder="41mm / Bespoke"
                    value={form.size}
                    onChange={(e) => setForm({ ...form, size: e.target.value })}
                  />
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="mb-1 block uppercase tracking-wider text-[11px] font-medium text-[var(--text)]">
                  {lang === 'ar' ? 'وصف القطعة وقصة الصنع' : 'Editorial Description & Craftsmanship'}
                </label>
                <textarea
                  rows={4}
                  className="w-full rounded-sm border border-[var(--border)] bg-[var(--surface)] p-3 text-xs text-[var(--text)] focus:border-champagne outline-none"
                  placeholder={lang === 'ar' ? 'تفاصيل الحرفية، ونوع الأحجار الكريمة، أو شهادات الأصالة...' : 'Handcrafted provenance, certified gemstones, or movement details...'}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>

              {/* Publish Toggle */}
              <div className="flex items-center justify-between rounded-sm border border-[var(--border)]/70 p-3 bg-[var(--bg)]/40">
                <div>
                  <span className="font-medium text-[var(--text)]">
                    {lang === 'ar' ? 'نشر القطعة فوراً في المتجر' : 'Publish to Marketplace Immediately'}
                  </span>
                  <p className="text-[10px] text-[var(--muted)]">
                    {lang === 'ar' ? 'ستكون مرئية لكافة المشترين والباحثين عن الرفاهية' : 'Will be visible to global collectors upon saving'}
                  </p>
                </div>
                <input
                  type="checkbox"
                  className="rounded text-champagne focus:ring-champagne h-4 w-4"
                  checked={form.publish}
                  onChange={(e) => setForm({ ...form, publish: e.target.checked })}
                />
              </div>

              {/* Submit Buttons */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-[var(--border)]">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setModalOpen(false)}
                >
                  {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                </Button>
                <Button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2 uppercase tracking-wider text-xs font-semibold"
                >
                  {submitting ? (lang === 'ar' ? 'جاري الحفظ...' : 'Saving Piece...') : (lang === 'ar' ? 'حفظ ونشر القطعة' : 'Save & Publish')}
                </Button>
              </div>

            </form>
          </div>
        </div>
      )}
    </div>
  )
}

// 3. Seller Orders — GET /seller/orders, POST /seller/orders/{vendorOrderId}/process|ship
export function SellerOrders() {
  const { lang } = useI18n()
  const qc = useQueryClient()
  const [shippingModal, setShippingModal] = useState<SellerOrderItem | null>(null)
  const [trackingNumber, setTrackingNumber] = useState('')
  const [carrier, setCarrier] = useState('DHL Express Luxury')
  const [actionError, setActionError] = useState('')

  const query = useQuery({ queryKey: ['seller-orders'], queryFn: sellerApi.listOrders })
  const orders = query.data?.items ?? []
  const refresh = () => qc.invalidateQueries({ queryKey: ['seller-orders'] })

  const process = useMutation({
    mutationFn: (id: string) => sellerApi.processOrder(id),
    onSuccess: refresh,
    onError: (err) => setActionError(getErrorMessage(err)),
  })

  const ship = useMutation({
    mutationFn: (v: { id: string; tracking: string; carrier: string }) =>
      sellerApi.shipOrder(v.id, v.tracking, v.carrier),
    onSuccess: () => {
      void refresh()
      setShippingModal(null)
      setTrackingNumber('')
    },
    onError: (err) => setActionError(getErrorMessage(err)),
  })

  const handleShipOrder = (e: FormEvent) => {
    e.preventDefault()
    if (!shippingModal) return
    setActionError('')
    ship.mutate({ id: shippingModal.vendorOrderId, tracking: trackingNumber.trim(), carrier: carrier.trim() })
  }

  const badge = (status: string) =>
    status === 'Delivered'
      ? 'bg-emerald-500/15 text-emerald-500'
      : status === 'Shipped'
      ? 'bg-blue-500/15 text-blue-400'
      : status === 'Processing' || status === 'Paid'
      ? 'bg-amber-500/15 text-amber-400'
      : status === 'Cancelled' || status === 'Refunded'
      ? 'bg-red-500/15 text-red-500'
      : 'bg-[var(--border)] text-[var(--muted)]'

  const [statusF, setStatusF] = useState<string>('all')
  const columns: Column<SellerOrderItem>[] = [
    { key: 'no', header: lang === 'ar' ? 'رقم الطلب' : 'Order ID', sortValue: (o) => o.orderNumber, render: (o) => <span className="font-mono text-xs font-semibold">{o.orderNumber}</span> },
    { key: 'date', header: lang === 'ar' ? 'التاريخ' : 'Date', sortValue: (o) => Date.parse(o.createdAt), render: (o) => shortDate(o.createdAt, lang) },
    { key: 'amt', header: lang === 'ar' ? 'المبلغ' : 'Subtotal', sortValue: (o) => o.subtotal, render: (o) => <span className="font-semibold" style={{ color: 'var(--accent-strong)' }}>{money(o.subtotal)}</span> },
    { key: 'st', header: lang === 'ar' ? 'الحالة' : 'Status', sortValue: (o) => o.status, render: (o) => <StatusBadge status={o.status} /> },
    { key: 'trk', header: lang === 'ar' ? 'رقم التتبع' : 'Tracking', render: (o) => (o.trackingNumber ? <span className="font-mono text-[11px] font-semibold" style={{ color: 'var(--accent-strong)' }}>{o.trackingNumber}</span> : '—') },
    { key: 'act', header: lang === 'ar' ? 'إجراء' : 'Fulfill', render: (o) => (
      <div className="flex justify-end gap-2">
        {o.status === 'Paid' || o.status === 'Processing' ? (
          <>
            {o.status === 'Paid' && (
              <button type="button" disabled={process.isPending} onClick={() => { setActionError(''); process.mutate(o.vendorOrderId) }} className="btn-outline px-3.5 py-1.5 text-xs">{lang === 'ar' ? 'بدء التجهيز' : 'Process'}</button>
            )}
            <button type="button" onClick={() => { setActionError(''); setShippingModal(o); setTrackingNumber(o.trackingNumber || '') }} className="btn-gold px-3.5 py-1.5 text-xs">
              <Truck className="h-3 w-3" /><span>{lang === 'ar' ? 'شحن الطلب' : 'Ship'}</span>
            </button>
          </>
        ) : o.status === 'Pending' ? (
          <span className="text-[11px]" style={{ color: 'var(--muted)' }}>{lang === 'ar' ? 'بانتظار الدفع' : 'Awaiting payment'}</span>
        ) : <span className="text-[11px]" style={{ color: 'var(--muted)' }}>—</span>}
      </div>
    ) },
  ]
  const shown = statusF === 'all' ? orders : orders.filter((o) => o.status === statusF)

  return (
    <div className="space-y-6">
      <PageHeader title={lang === 'ar' ? 'إدارة الطلبات والشحن' : 'Orders & Fulfillment'} subtitle={lang === 'ar' ? 'متابعة طلبات المقتنين وتزويدهم ببوالص الشحن' : 'Fulfill client orders and assign tracking codes'} />

      {query.error ? <ErrorBox error={query.error} lang={lang} onRetry={() => void query.refetch()} /> : null}
      {actionError && !shippingModal ? <ErrorBox error={new Error(actionError)} lang={lang} /> : null}

      <div className="flex flex-wrap gap-2" role="group" aria-label={lang === 'ar' ? 'تصفية الحالة' : 'Status filter'}>
        {['all', 'Paid', 'Processing', 'Shipped', 'Delivered', 'Pending', 'Cancelled'].map((k) => (
          <button key={k} type="button" aria-pressed={statusF === k} className={`chip ${statusF === k ? 'is-active' : ''}`} onClick={() => setStatusF(k)}>{k === 'all' ? (lang === 'ar' ? 'الكل' : 'All') : localizeStatus(k, lang)}</button>
        ))}
      </div>

      <Panel bodyClassName="!p-0">
        <DataTable rows={shown} columns={columns} rowKey={(o) => o.vendorOrderId} loading={query.isLoading} pageSize={10} initialSort={{ key: 'date', dir: 'desc' }}
          searchText={(o) => `${o.orderNumber} ${o.trackingNumber ?? ''}`} searchPlaceholder={lang === 'ar' ? 'ابحث برقم الطلب…' : 'Search by order number…'}
          emptyTitle={lang === 'ar' ? 'لا توجد طلبات بعد' : 'No orders yet'} emptyText={lang === 'ar' ? 'عندما يطلب العملاء منتجاتك ستظهر هنا.' : 'When customers order your pieces they will show up here.'} />
      </Panel>

      {/* Ship Modal */}
      {shippingModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setShippingModal(null)} />
          <div className="relative z-50 w-full max-w-md rounded-sm border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl">
            <h3 className="font-display text-lg text-[var(--text)] mb-1">
              {lang === 'ar' ? 'تجهيز الشحن للطلب' : 'Shipment Dispatch'}
            </h3>
            <p className="text-xs text-[var(--muted)] mb-4">{shippingModal.orderNumber}</p>
            {actionError && (
              <div role="alert" className="mb-3 rounded-sm border border-red-500/30 bg-red-500/10 p-2 text-xs text-red-500">
                {actionError}
              </div>
            )}
            <form onSubmit={handleShipOrder} className="space-y-4 text-xs">
              <div>
                <label className="mb-1 block uppercase tracking-wider text-[11px] font-medium text-[var(--text)]">
                  {lang === 'ar' ? 'شركة الشحن' : 'Carrier'}
                </label>
                <select
                  value={carrier}
                  onChange={(e) => setCarrier(e.target.value)}
                  className="w-full rounded-sm border border-[var(--border)] bg-[var(--surface)] p-2 text-xs text-[var(--text)] focus:border-champagne outline-none"
                >
                  <option value="DHL Express Luxury">DHL Express Luxury</option>
                  <option value="FedEx High Value">FedEx High Value Priority</option>
                  <option value="Brinks Armored Courier">Brinks Armored Courier</option>
                  <option value="Aramex Shield">Aramex Shield</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block uppercase tracking-wider text-[11px] font-medium text-[var(--text)]">
                  {lang === 'ar' ? 'رقم التتبع / البوليصة *' : 'Tracking Number *'}
                </label>
                <Input
                  required
                  placeholder="e.g. LUX-892193-AE"
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border)]">
                <Button type="button" variant="outline" onClick={() => setShippingModal(null)}>
                  {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                </Button>
                <Button type="submit" disabled={ship.isPending}>
                  {ship.isPending ? '...' : lang === 'ar' ? 'تأكيد الشحن' : 'Confirm Dispatch'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

// 4. Seller Store — read-only: the API has no boutique-profile update endpoint yet (see docs/FRONTEND_BACKEND_GAPS.md)
export function SellerStore() {
  const { lang } = useI18n()
  const user = useAuth((s) => s.user)
  if (!user) return <Navigate to="/login" replace />

  const rows: [string, React.ReactNode][] = [
    [lang === 'ar' ? 'اسم صاحب الحساب' : 'Account holder', user.fullName || '—'],
    [lang === 'ar' ? 'البريد الإلكتروني' : 'Email', user.email],
    ['Boutique ID', <span key="id" className="font-mono text-xs">{user.boutiqueId || '—'}</span>],
    [lang === 'ar' ? 'حالة الاعتماد' : 'Verification', user.boutiqueStatus ? <StatusBadge key="st" status={user.boutiqueStatus} /> : '—'],
  ]
  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader title={lang === 'ar' ? 'ملف البوتيك' : 'Atelier Profile'} subtitle={lang === 'ar' ? 'بيانات حسابك كما هي مسجلة في المنصة' : 'Your account details as registered on the platform'} />
      <Panel>
        {rows.map(([k, v], i) => (
          <div key={i} className="flex items-center justify-between gap-4 border-b py-3 text-sm last:border-0" style={{ borderColor: 'var(--border)' }}>
            <span style={{ color: 'var(--muted)' }}>{k}</span><span className="break-all text-end font-medium">{v}</span>
          </div>
        ))}
      </Panel>
      <p className="text-xs" style={{ color: 'var(--muted)' }}>
        {lang === 'ar' ? 'تعديل النبذة التعريفية للبوتيك سيتوفر بعد إضافة واجهة الـ API الخاصة به.' : 'Editing the public boutique profile will be available once the profile API is added.'}
      </p>
    </div>
  )
}
