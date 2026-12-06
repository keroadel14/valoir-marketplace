import { useState, useMemo, FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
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
  X,
  ArrowRight,
} from 'lucide-react'

export type { SellerProductItem as SellerProduct, SellerOrderItem as SellerOrder }

const money = (n: number) => `$${Number(n || 0).toLocaleString()}`
const shortDate = (iso?: string) => (iso ? new Date(iso).toLocaleDateString() : '—')

function ErrorBox({ error, onRetry, lang }: { error: unknown; onRetry?: () => void; lang: string }) {
  return (
    <div
      role="alert"
      className="rounded-sm border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-500 flex items-center justify-between gap-3"
    >
      <span className="flex items-center gap-2">
        <AlertCircle className="h-4 w-4 shrink-0" />
        <span>{getErrorMessage(error)}</span>
      </span>
      {onRetry && (
        <button type="button" onClick={onRetry} className="underline shrink-0">
          {lang === 'ar' ? 'إعادة المحاولة' : 'Retry'}
        </button>
      )}
    </div>
  )
}

function Kpi({
  label,
  value,
  hint,
  icon,
  loading,
  testId,
}: {
  label: string
  value: string
  hint?: string
  icon: React.ReactNode
  loading: boolean
  testId: string
}) {
  return (
    <div className="rounded-sm border border-[var(--border)] bg-[var(--surface)] p-5" data-testid={testId}>
      <div className="flex items-center justify-between text-[var(--muted)] mb-3">
        <span className="text-xs uppercase tracking-wider">{label}</span>
        {icon}
      </div>
      <div className="font-display text-2xl font-semibold text-[var(--text)]">
        {loading ? <Spinner className="h-5 w-5" /> : value}
      </div>
      {hint && !loading && <p className="mt-1 text-[11px] text-[var(--muted)]">{hint}</p>}
    </div>
  )
}

// 1. Seller Overview — every number is computed from GET /seller/products and GET /seller/orders
export function SellerOverview() {
  const { lang } = useI18n()
  const user = useAuth((s) => s.user)
  const products = useQuery({ queryKey: ['seller-products'], queryFn: sellerApi.listProducts, enabled: !!user })
  const orders = useQuery({ queryKey: ['seller-orders'], queryFn: sellerApi.listOrders, enabled: !!user })

  const stats = useMemo(
    () =>
      products.data && orders.data ? computeSellerStats(products.data.items, orders.data.items) : null,
    [products.data, orders.data],
  )

  if (!user) return <Navigate to="/login" replace />

  const loading = products.isLoading || orders.isLoading
  const error = products.error || orders.error
  const truncated = !!(products.data?.truncated || orders.data?.truncated)
  const approved = (user.boutiqueStatus ?? '').toLowerCase() === 'approved'
  const dash = '—'

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Welcome Banner */}
      <div className="rounded-sm border border-champagne/40 bg-gradient-to-r from-champagne/15 via-[var(--surface)] to-[var(--surface)] p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-champagne text-xs uppercase tracking-[0.25em] font-semibold mb-1">
              <Sparkles className="h-3.5 w-3.5" />
              <span>{lang === 'ar' ? 'منصة البوتيكات الفاخرة' : 'Atelier Portal'}</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-medium text-[var(--text)]">
              {lang === 'ar' ? `مرحباً بك، ${user.fullName || ''}` : `Welcome, ${user.fullName || 'Maison'}`}
            </h1>
            <p className="mt-1 text-xs text-[var(--muted)]">
              {lang === 'ar'
                ? 'إدارة كتالوج القطع الثمينة، ومتابعة الطلبات، وتجهيز الشحن المؤمن دولياً'
                : 'Curate your luxury catalog, fulfill bespoke orders and manage your atelier'}
            </p>
          </div>

          <Link
            to="/seller/products"
            className="btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-xs uppercase tracking-wider"
          >
            <Plus className="h-4 w-4" />
            <span>{lang === 'ar' ? 'إضافة منتج جديد' : 'Add New Product'}</span>
          </Link>
        </div>
      </div>

      {!approved && (
        <div
          role="status"
          className="rounded-sm border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-500"
        >
          {lang === 'ar'
            ? 'لا يمكن نشر المنتجات قبل اعتماد البوتيك من الإدارة.'
            : 'Your boutique must be approved by the platform before you can publish products.'}
        </div>
      )}

      {error ? (
        <ErrorBox
          error={error}
          lang={lang}
          onRetry={() => {
            void products.refetch()
            void orders.refetch()
          }}
        />
      ) : null}

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Kpi
          testId="kpi-gross"
          loading={loading}
          label={lang === 'ar' ? 'إجمالي المبيعات' : 'Gross Volume'}
          icon={<DollarSign className="h-4 w-4 text-champagne" />}
          value={stats ? money(stats.grossVolume) : dash}
          hint={stats ? `${stats.paidOrders} ${lang === 'ar' ? 'طلب مدفوع' : 'paid orders'}` : undefined}
        />
        <Kpi
          testId="kpi-active"
          loading={loading}
          label={lang === 'ar' ? 'القطع المعروضة' : 'Active Pieces'}
          icon={<Package className="h-4 w-4 text-champagne" />}
          value={stats ? String(stats.publishedProducts) : dash}
          hint={stats ? `${stats.totalProducts} ${lang === 'ar' ? 'إجمالي القطع' : 'total pieces'}` : undefined}
        />
        <Kpi
          testId="kpi-tofulfill"
          loading={loading}
          label={lang === 'ar' ? 'طلبات تنتظر الشحن' : 'Orders To Fulfill'}
          icon={<Truck className="h-4 w-4 text-champagne" />}
          value={stats ? String(stats.toFulfill) : dash}
          hint={
            stats && stats.toFulfill > 0
              ? lang === 'ar'
                ? 'تحتاج لتحديث بوليصة الشحن'
                : 'Require carrier tracking'
              : undefined
          }
        />
        <Kpi
          testId="kpi-rate"
          loading={loading}
          label={lang === 'ar' ? 'نسبة الامتثال' : 'Fulfillment Rate'}
          icon={<CheckCircle2 className="h-4 w-4 text-champagne" />}
          value={stats && stats.fulfillmentRate !== null ? `${stats.fulfillmentRate}%` : dash}
          hint={
            stats && stats.fulfillmentRate === null
              ? lang === 'ar'
                ? 'لا توجد طلبات مدفوعة بعد'
                : 'No paid orders yet'
              : undefined
          }
        />
      </div>

      {truncated && (
        <p className="text-[11px] text-[var(--muted)]">
          {lang === 'ar'
            ? 'تم احتساب أحدث السجلات فقط (الحد الأقصى للعرض).'
            : 'Figures are based on the most recent records only (display limit reached).'}
        </p>
      )}

      {/* Quick Links & Status */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-sm border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4">
          <h3 className="font-display text-lg text-[var(--text)]">
            {lang === 'ar' ? 'حالة حساب البوتيك' : 'Atelier Accreditation Status'}
          </h3>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between py-1 border-b border-[var(--border)]/60">
              <span className="text-[var(--muted)]">Boutique ID</span>
              <span className="font-mono text-[var(--text)]">{user.boutiqueId || dash}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-[var(--border)]/60">
              <span className="text-[var(--muted)]">{lang === 'ar' ? 'حالة الاعتماد' : 'Verification'}</span>
              <span className="text-champagne font-medium uppercase tracking-wider">
                {localizeStatus(user.boutiqueStatus, lang)}
              </span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-[var(--muted)]">{lang === 'ar' ? 'البريد الإلكتروني' : 'Account email'}</span>
              <span className="text-[var(--text)]">{user.email}</span>
            </div>
          </div>
        </div>

        <div className="rounded-sm border border-[var(--border)] bg-[var(--surface)] p-6 space-y-3">
          <h3 className="font-display text-lg text-[var(--text)]">
            {lang === 'ar' ? 'إجراءات سريعة' : 'Quick Actions'}
          </h3>
          <div className="flex flex-col gap-2 pt-1">
            <Link
              to="/seller/products"
              className="flex items-center justify-between p-3 rounded-sm border border-[var(--border)]/60 hover:border-champagne hover:bg-[var(--bg)]/50 transition-all text-xs"
            >
              <div className="flex items-center gap-2">
                <Package className="h-4 w-4 text-champagne" />
                <span className="font-medium text-[var(--text)]">
                  {lang === 'ar' ? 'إدارة كتالوج المنتجات' : 'Catalog Management'}
                </span>
              </div>
              <ArrowRight className="h-4 w-4 text-[var(--muted)] rtl:rotate-180" />
            </Link>
            <Link
              to="/seller/orders"
              className="flex items-center justify-between p-3 rounded-sm border border-[var(--border)]/60 hover:border-champagne hover:bg-[var(--bg)]/50 transition-all text-xs"
            >
              <div className="flex items-center gap-2">
                <ShoppingBag className="h-4 w-4 text-champagne" />
                <span className="font-medium text-[var(--text)]">
                  {lang === 'ar' ? 'متابعة الطلبات وتعيين أرقام الشحن' : 'Fulfill Orders & Add Tracking'}
                </span>
              </div>
              <ArrowRight className="h-4 w-4 text-[var(--muted)] rtl:rotate-180" />
            </Link>
          </div>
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

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Toast */}
      {successToast && (
        <div
          role="status"
          className="rounded-sm border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-500 flex items-center gap-2"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{successToast}</span>
        </div>
      )}

      {/* Header & Add Button */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-[var(--border)]/60 pb-5">
        <div>
          <h2 className="font-display text-2xl text-[var(--text)] font-medium">
            {lang === 'ar' ? 'كتالوج المنتجات' : 'Atelier Catalog'}
          </h2>
          <p className="mt-1 text-xs text-[var(--muted)]">
            {lang === 'ar'
              ? 'إدارة أسعار القطع ونشر الإبداعات في المتجر'
              : 'Add new creations, manage pricing and publish to the marketplace'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setErrorMsg('')
            setModalOpen(true)
          }}
          className="btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-xs uppercase tracking-wider font-semibold shadow-md"
        >
          <Plus className="h-4 w-4" />
          <span>{lang === 'ar' ? 'إضافة منتج جديد' : 'New Creation'}</span>
        </button>
      </div>

      {query.error ? <ErrorBox error={query.error} lang={lang} onRetry={() => void query.refetch()} /> : null}

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--muted)]" />
          <Input
            placeholder={lang === 'ar' ? 'بحث بالاسم...' : 'Search by piece name...'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="ps-9 text-xs"
          />
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-[var(--muted)]">{lang === 'ar' ? 'الحالة:' : 'Filter:'}</span>
          {['all', 'published', 'draft'].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setFilterStatus(s)}
              className={`px-3 py-1 rounded-sm uppercase tracking-wider text-[11px] transition-colors ${
                filterStatus === s
                  ? 'bg-champagne text-charcoal font-semibold'
                  : 'bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--text)] border border-[var(--border)]'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Products Table */}
      <div className="rounded-sm border border-[var(--border)] bg-[var(--surface)] overflow-x-auto">
        <table className="w-full text-start text-xs">
          <thead className="border-b border-[var(--border)] bg-[var(--bg)]/50 text-[10px] uppercase tracking-[0.2em] text-[var(--muted)]">
            <tr>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'القطعة' : 'Piece / Creation'}</th>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'السعر' : 'Price'}</th>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'تاريخ الإضافة' : 'Added'}</th>
              <th className="py-3 px-4 text-end">{lang === 'ar' ? 'معاينة' : 'Actions'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]/60">
            {query.isLoading ? (
              <tr>
                <td colSpan={5} className="py-8 text-center text-[var(--muted)]">
                  {lang === 'ar' ? 'جاري تحميل الكتالوج...' : 'Loading creations...'}
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-12 text-center text-[var(--muted)]">
                  <Package className="h-8 w-8 mx-auto mb-2 text-champagne/40" />
                  <p className="font-display text-sm">
                    {products.length === 0
                      ? lang === 'ar'
                        ? 'لا توجد منتجات بعد'
                        : 'No creations yet'
                      : lang === 'ar'
                      ? 'لا توجد منتجات مطابقة'
                      : 'No matching creations found'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setModalOpen(true)}
                    className="mt-3 text-xs text-champagne hover:underline inline-flex items-center gap-1"
                  >
                    <Plus className="h-3 w-3" />
                    <span>{lang === 'ar' ? 'أضف أول قطعة لك الآن' : 'Add your first creation'}</span>
                  </button>
                </td>
              </tr>
            ) : (
              filtered.map((item) => (
                <tr key={item.id} className="hover:bg-[var(--bg)]/40 transition-colors">
                  <td className="py-3.5 px-4 font-medium text-[var(--text)]">
                    <div className="flex flex-col">
                      <span className="font-display text-sm">{item.title}</span>
                      <span className="text-[10px] text-[var(--muted)] font-mono">{item.slug}</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 font-semibold text-champagne">{money(item.basePrice)}</td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-medium ${statusStyle(item.status)}`}
                    >
                      {localizeStatus(item.status, lang)}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-[var(--muted)]">{shortDate(item.createdAt)}</td>
                  <td className="py-3.5 px-4 text-end">
                    {item.status === 'Published' ? (
                      <Link
                        to={`/product/${item.slug}`}
                        className="inline-flex items-center gap-1 text-[var(--muted)] hover:text-champagne transition-colors"
                        title={lang === 'ar' ? 'معاينة في المتجر' : 'View in Store'}
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </Link>
                    ) : (
                      <span className="text-[var(--muted)]">—</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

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

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="border-b border-[var(--border)]/60 pb-5">
        <h2 className="font-display text-2xl text-[var(--text)] font-medium">
          {lang === 'ar' ? 'إدارة الطلبات والشحن' : 'Orders & Fulfillment'}
        </h2>
        <p className="mt-1 text-xs text-[var(--muted)]">
          {lang === 'ar'
            ? 'متابعة طلبات المقتنين وتزويدهم ببوالص الشحن'
            : 'Fulfill client orders and assign tracking codes'}
        </p>
      </div>

      {query.error ? <ErrorBox error={query.error} lang={lang} onRetry={() => void query.refetch()} /> : null}
      {actionError && !shippingModal ? <ErrorBox error={new Error(actionError)} lang={lang} /> : null}

      <div className="rounded-sm border border-[var(--border)] bg-[var(--surface)] overflow-x-auto">
        <table className="w-full text-start text-xs">
          <thead className="border-b border-[var(--border)] bg-[var(--bg)]/50 text-[10px] uppercase tracking-[0.2em] text-[var(--muted)]">
            <tr>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'رقم الطلب' : 'Order ID'}</th>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'التاريخ' : 'Date'}</th>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'المبلغ' : 'Subtotal'}</th>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'رقم التتبع' : 'Tracking'}</th>
              <th className="py-3 px-4 text-end">{lang === 'ar' ? 'إجراء' : 'Fulfill'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]/60">
            {query.isLoading ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-[var(--muted)]">
                  {lang === 'ar' ? 'جاري التحميل...' : 'Loading orders...'}
                </td>
              </tr>
            ) : orders.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-[var(--muted)]">
                  <ShoppingBag className="h-8 w-8 mx-auto mb-2 text-champagne/40" />
                  <p className="font-display text-sm">{lang === 'ar' ? 'لا توجد طلبات بعد' : 'No orders yet'}</p>
                </td>
              </tr>
            ) : (
              orders.map((o) => (
                <tr key={o.vendorOrderId} className="hover:bg-[var(--bg)]/40 transition-colors">
                  <td className="py-3.5 px-4 font-mono font-semibold text-[var(--text)]">{o.orderNumber}</td>
                  <td className="py-3.5 px-4 text-[var(--muted)]">{shortDate(o.createdAt)}</td>
                  <td className="py-3.5 px-4 font-semibold text-champagne">{money(o.subtotal)}</td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider ${badge(o.status)}`}
                    >
                      {localizeStatus(o.status, lang)}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 font-mono text-[11px] text-[var(--muted)]">
                    {o.trackingNumber ? <span className="text-champagne font-medium">{o.trackingNumber}</span> : '—'}
                  </td>
                  <td className="py-3.5 px-4 text-end">
                    {o.status === 'Paid' || o.status === 'Processing' ? (
                      <div className="inline-flex items-center gap-2">
                        {o.status === 'Paid' && (
                          <button
                            type="button"
                            disabled={process.isPending}
                            onClick={() => {
                              setActionError('')
                              process.mutate(o.vendorOrderId)
                            }}
                            className="btn-outline px-3 py-1 text-[11px] uppercase tracking-wider"
                          >
                            {lang === 'ar' ? 'بدء التجهيز' : 'Process'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setActionError('')
                            setShippingModal(o)
                            setTrackingNumber(o.trackingNumber || '')
                          }}
                          className="btn-outline px-3 py-1 text-[11px] uppercase tracking-wider inline-flex items-center gap-1 text-champagne border-champagne/40"
                        >
                          <Truck className="h-3 w-3" />
                          <span>{lang === 'ar' ? 'شحن الطلب' : 'Ship'}</span>
                        </button>
                      </div>
                    ) : o.status === 'Pending' ? (
                      <span className="text-[10px] text-[var(--muted)]">
                        {lang === 'ar' ? 'بانتظار الدفع' : 'Awaiting payment'}
                      </span>
                    ) : (
                      <span className="text-[10px] text-[var(--muted)]">—</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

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

  const rows: [string, string][] = [
    [lang === 'ar' ? 'اسم صاحب الحساب' : 'Account holder', user.fullName || '—'],
    [lang === 'ar' ? 'البريد الإلكتروني' : 'Email', user.email],
    ['Boutique ID', user.boutiqueId || '—'],
    [lang === 'ar' ? 'حالة الاعتماد' : 'Verification', localizeStatus(user.boutiqueStatus, lang)],
  ]

  return (
    <div className="max-w-2xl space-y-6 animate-in fade-in duration-300">
      <div className="border-b border-[var(--border)]/60 pb-4">
        <h2 className="font-display text-2xl text-[var(--text)] font-medium">
          {lang === 'ar' ? 'ملف البوتيك' : 'Atelier Profile'}
        </h2>
        <p className="mt-1 text-xs text-[var(--muted)]">
          {lang === 'ar'
            ? 'بيانات حسابك كما هي مسجلة في المنصة'
            : 'Your account details as registered on the platform'}
        </p>
      </div>

      <div className="rounded-sm border border-[var(--border)] bg-[var(--surface)] p-6 space-y-2 text-xs">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between py-1.5 border-b border-[var(--border)]/60 last:border-0">
            <span className="text-[var(--muted)]">{k}</span>
            <span className="text-[var(--text)] break-all text-end">{v}</span>
          </div>
        ))}
      </div>

      <p className="text-[11px] text-[var(--muted)]">
        {lang === 'ar'
          ? 'تعديل النبذة التعريفية للبوتيك سيتوفر بعد إضافة واجهة الـ API الخاصة به.'
          : 'Editing the public boutique profile will be available once the profile API is added.'}
      </p>
    </div>
  )
}
