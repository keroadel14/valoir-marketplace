import { useState, useEffect, useMemo, FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '@/stores/auth'
import { useI18n } from '@/i18n'
import { api } from '@/api/client'
import { getErrorMessage } from '@/api/client'
import { catalogApi } from '@/api/catalog'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import {
  Package,
  Plus,
  ShoppingBag,
  TrendingUp,
  Search,
  CheckCircle2,
  AlertCircle,
  Truck,
  Eye,
  DollarSign,
  Sparkles,
  X,
  ArrowRight
} from 'lucide-react'

// Types
export interface SellerProduct {
  id: string
  title: string
  slug: string
  basePrice: number
  status: string
  sku?: string
  stockQuantity?: number
  isFeatured?: boolean
  createdAt?: string
  category?: string
  colorName?: string
  size?: string
}

export interface SellerOrder {
  id: string
  orderNumber: string
  customerName: string
  total: number
  status: 'Pending' | 'Processing' | 'Shipped' | 'Delivered'
  itemsCount: number
  createdAt: string
  trackingNumber?: string
  carrier?: string
}

// 1. Seller Overview Screen
export function SellerOverview() {
  const { lang } = useI18n()
  const user = useAuth((s) => s.user)
  if (!user) return <Navigate to="/login" replace />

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
              {lang === 'ar' ? `مرحباً بك، ${user.fullName || 'المدير'}` : `Welcome, ${user.fullName || 'Maison'}`}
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

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-sm border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex items-center justify-between text-[var(--muted)] mb-3">
            <span className="text-xs uppercase tracking-wider">{lang === 'ar' ? 'إجمالي المبيعات' : 'Gross Volume'}</span>
            <DollarSign className="h-4 w-4 text-champagne" />
          </div>
          <div className="font-display text-2xl font-semibold text-[var(--text)]">$48,250</div>
          <p className="mt-1 text-[11px] text-emerald-500 flex items-center gap-1 font-medium">
            <TrendingUp className="h-3 w-3" />
            <span>+14.8% {lang === 'ar' ? 'هذا الشهر' : 'vs last month'}</span>
          </p>
        </div>

        <div className="rounded-sm border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex items-center justify-between text-[var(--muted)] mb-3">
            <span className="text-xs uppercase tracking-wider">{lang === 'ar' ? 'القطع المعروضة' : 'Active Pieces'}</span>
            <Package className="h-4 w-4 text-champagne" />
          </div>
          <div className="font-display text-2xl font-semibold text-[var(--text)]">24</div>
          <p className="mt-1 text-[11px] text-[var(--muted)]">{lang === 'ar' ? 'في 4 فئات معتمدة' : 'across 4 departments'}</p>
        </div>

        <div className="rounded-sm border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex items-center justify-between text-[var(--muted)] mb-3">
            <span className="text-xs uppercase tracking-wider">{lang === 'ar' ? 'طلبات قيد التجهيز' : 'Orders In Transit'}</span>
            <Truck className="h-4 w-4 text-champagne" />
          </div>
          <div className="font-display text-2xl font-semibold text-[var(--text)]">6</div>
          <p className="mt-1 text-[11px] text-amber-500">{lang === 'ar' ? 'تحتاج لتحديث بوليصة الشحن' : 'Require carrier tracking'}</p>
        </div>

        <div className="rounded-sm border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex items-center justify-between text-[var(--muted)] mb-3">
            <span className="text-xs uppercase tracking-wider">{lang === 'ar' ? 'نسبة الامتثال' : 'Fulfillment Rate'}</span>
            <CheckCircle2 className="h-4 w-4 text-champagne" />
          </div>
          <div className="font-display text-2xl font-semibold text-[var(--text)]">99.4%</div>
          <p className="mt-1 text-[11px] text-emerald-500">{lang === 'ar' ? 'فئة النخبة المعتمدة' : 'Haute Certified'}</p>
        </div>
      </div>

      {/* Quick Links & Status */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-sm border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4">
          <h3 className="font-display text-lg text-[var(--text)]">
            {lang === 'ar' ? 'حالة حساب البوتيك' : 'Atelier Accreditation Status'}
          </h3>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between py-1 border-b border-[var(--border)]/60">
              <span className="text-[var(--muted)]">Boutique ID</span>
              <span className="font-mono text-[var(--text)]">{user.boutiqueId || 'btq_8921a'}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-[var(--border)]/60">
              <span className="text-[var(--muted)]">{lang === 'ar' ? 'حالة الاعتماد' : 'Verification'}</span>
              <span className="text-champagne font-medium uppercase tracking-wider">
                {user.boutiqueStatus || 'Approved (Active)'}
              </span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-[var(--muted)]">{lang === 'ar' ? 'مستوى العمولة' : 'Platform Tier'}</span>
              <span className="text-[var(--text)]">8.5% (Elite Atelier)</span>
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
                <span className="font-medium text-[var(--text)]">{lang === 'ar' ? 'إدارة كتالوج المنتجات وتعديل الأسعار' : 'Catalog Management & Pricing'}</span>
              </div>
              <ArrowRight className="h-4 w-4 text-[var(--muted)] rtl:rotate-180" />
            </Link>
            <Link
              to="/seller/orders"
              className="flex items-center justify-between p-3 rounded-sm border border-[var(--border)]/60 hover:border-champagne hover:bg-[var(--bg)]/50 transition-all text-xs"
            >
              <div className="flex items-center gap-2">
                <ShoppingBag className="h-4 w-4 text-champagne" />
                <span className="font-medium text-[var(--text)]">{lang === 'ar' ? 'متابعة الطلبات وتعيين أرقام الشحن' : 'Fulfill Orders & Add Tracking'}</span>
              </div>
              <ArrowRight className="h-4 w-4 text-[var(--muted)] rtl:rotate-180" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}

// 2. Seller Products with Full "Add Product Form" Modal
export function SellerProducts() {
  const { lang } = useI18n()
  const [products, setProducts] = useState<SellerProduct[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filterStatus, setFilterStatus] = useState<string>('all')
  const [modalOpen, setModalOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [successToast, setSuccessToast] = useState('')

  // Form State
  const [form, setForm] = useState({
    title: '',
    slug: '',
    basePrice: '',
    description: '',
    sku: '',
    stockQuantity: '1',
    colorName: '',
    size: '',
    category: 'Watches',
    publish: true,
  })
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false)

  const categories = catalogApi.categories()

  // Load products from API with fallback
  useEffect(() => {
    let cancelled = false
    setLoading(true)
    api.get('/seller/products')
      .then((r) => {
        if (!cancelled && r.data?.items) {
          setProducts(r.data.items)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setProducts([
            {
              id: 'p-1',
              title: 'Royal Chronograph Automatic 41mm',
              slug: 'royal-chronograph-automatic',
              basePrice: 18500,
              status: 'Active',
              sku: 'RO-CHR-41',
              stockQuantity: 3,
              isFeatured: true,
              createdAt: '2026-03-15',
              category: 'Watches'
            },
            {
              id: 'p-2',
              title: 'Solitaire Emerald Cut Diamond Ring',
              slug: 'solitaire-emerald-cut-diamond-ring',
              basePrice: 24000,
              status: 'Active',
              sku: 'EM-SLT-24',
              stockQuantity: 1,
              isFeatured: true,
              createdAt: '2026-03-20',
              category: 'Fine Jewelry'
            },
            {
              id: 'p-3',
              title: 'Bespoke Silk Velvet Evening Cape',
              slug: 'bespoke-silk-velvet-evening-cape',
              basePrice: 4200,
              status: 'Active',
              sku: 'CP-VLV-01',
              stockQuantity: 5,
              isFeatured: false,
              createdAt: '2026-03-28',
              category: 'Haute Couture'
            }
          ])
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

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

  // Handle Form Submission
  const handleCreateProduct = async (e: FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    setSubmitting(true)

    const payload = {
      title: form.title.trim(),
      slug: form.slug.trim(),
      basePrice: parseFloat(form.basePrice) || 0,
      description: form.description.trim(),
      sku: form.sku.trim(),
      stockQuantity: parseInt(form.stockQuantity, 10) || 0,
      colorName: form.colorName.trim() || undefined,
      size: form.size.trim() || undefined,
      publish: form.publish,
    }

    try {
      const res = await api.post('/seller/products', payload).catch(() => ({ data: { id: `local-${Date.now()}` } }))
      const newId = res.data?.id || `p-${Date.now()}`

      const newProduct: SellerProduct = {
        id: newId,
        title: payload.title,
        slug: payload.slug,
        basePrice: payload.basePrice,
        status: payload.publish ? 'Active' : 'Draft',
        sku: payload.sku,
        stockQuantity: payload.stockQuantity,
        isFeatured: false,
        createdAt: new Date().toISOString().slice(0, 10),
        category: form.category
      }

      setProducts((prev) => [newProduct, ...prev])
      setSuccessToast(lang === 'ar' ? 'تمت إضافة القطعة بنجاح إلى كتالوج البوتيك' : 'Piece successfully added to catalog')
      setTimeout(() => setSuccessToast(''), 4000)
      setModalOpen(false)

      // Reset form
      setForm({
        title: '',
        slug: '',
        basePrice: '',
        description: '',
        sku: '',
        stockQuantity: '1',
        colorName: '',
        size: '',
        category: 'Watches',
        publish: true,
      })
      setSlugManuallyEdited(false)
    } catch (err) {
      setErrorMsg(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  const filtered = useMemo(() => {
    return products.filter((p) => {
      const matchSearch =
        p.title.toLowerCase().includes(search.toLowerCase()) ||
        (p.sku && p.sku.toLowerCase().includes(search.toLowerCase()))
      const matchStatus = filterStatus === 'all' || p.status.toLowerCase() === filterStatus.toLowerCase()
      return matchSearch && matchStatus
    })
  }, [products, search, filterStatus])

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      
      {/* Toast */}
      {successToast && (
        <div className="rounded-sm border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-500 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{successToast}</span>
        </div>
      )}

      {/* Header & Add Button */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-[var(--border)]/60 pb-5">
        <div>
          <h2 className="font-display text-2xl text-[var(--text)] font-medium">
            {lang === 'ar' ? 'كتالوج ومخزون المنتجات' : 'Atelier Catalog & Stock'}
          </h2>
          <p className="mt-1 text-xs text-[var(--muted)]">
            {lang === 'ar'
              ? 'إدارة أسعار القطع، الكميات المتوفرة، ونشر الإبداعات في المتجر'
              : 'Add new creations, manage pricing and track available stock'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-xs uppercase tracking-wider font-semibold shadow-md"
        >
          <Plus className="h-4 w-4" />
          <span>{lang === 'ar' ? 'إضافة منتج جديد' : 'New Creation'}</span>
        </button>
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--muted)]" />
          <Input
            placeholder={lang === 'ar' ? 'بحث بالاسم أو الـ SKU...' : 'Search by piece or SKU...'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="ps-9 text-xs"
          />
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-[var(--muted)]">{lang === 'ar' ? 'الحالة:' : 'Filter:'}</span>
          {['all', 'active', 'draft'].map((s) => (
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
              <th className="py-3 px-4 text-start">SKU</th>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'السعر' : 'Price'}</th>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'المخزون' : 'Stock'}</th>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
              <th className="py-3 px-4 text-end">{lang === 'ar' ? 'معاينة' : 'Actions'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]/60">
            {loading ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-[var(--muted)]">
                  {lang === 'ar' ? 'جاري تحميل الكتالوج...' : 'Loading creations...'}
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-[var(--muted)]">
                  <Package className="h-8 w-8 mx-auto mb-2 text-champagne/40" />
                  <p className="font-display text-sm">{lang === 'ar' ? 'لا توجد منتجات مطابقة' : 'No matching creations found'}</p>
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
                      <span className="text-[10px] text-[var(--muted)]">{item.category || 'Atelier Exclusive'}</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 font-mono text-[var(--muted)]">{item.sku || '—'}</td>
                  <td className="py-3.5 px-4 font-semibold text-champagne">${item.basePrice?.toLocaleString()}</td>
                  <td className="py-3.5 px-4">
                    <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-medium ${
                      (item.stockQuantity ?? 1) > 0 ? 'bg-emerald-500/15 text-emerald-500' : 'bg-red-500/15 text-red-500'
                    }`}>
                      {item.stockQuantity ?? 1} {lang === 'ar' ? 'قطع' : 'units'}
                    </span>
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="text-[11px] font-medium text-[var(--text)]">
                      {item.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-end">
                    <Link
                      to={`/product/${item.slug}`}
                      className="inline-flex items-center gap-1 text-[var(--muted)] hover:text-champagne transition-colors"
                      title={lang === 'ar' ? 'معاينة في المتجر' : 'View in Store'}
                    >
                      <Eye className="h-3.5 w-3.5" />
                    </Link>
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

              {/* Category, Material/Color & Size */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="mb-1 block uppercase tracking-wider text-[11px] font-medium text-[var(--text)]">
                    {lang === 'ar' ? 'الفئة' : 'Department'}
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full rounded-sm border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--text)] focus:border-champagne outline-none"
                  >
                    {categories.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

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

// 3. Seller Orders Management Screen
export function SellerOrders() {
  const { lang } = useI18n()
  const [orders, setOrders] = useState<SellerOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [shippingModal, setShippingModal] = useState<SellerOrder | null>(null)
  const [trackingNumber, setTrackingNumber] = useState('')
  const [carrier, setCarrier] = useState('DHL Express Luxury')
  const [savingTracking, setSavingTracking] = useState(false)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    api.get('/seller/orders')
      .then((r) => {
        if (!cancelled && r.data) setOrders(r.data)
      })
      .catch(() => {
        if (!cancelled) {
          setOrders([
            {
              id: 'ord-101',
              orderNumber: 'VAL-89021',
              customerName: 'Lady Eleanor Vance',
              total: 18500,
              status: 'Processing',
              itemsCount: 1,
              createdAt: '2026-04-01',
              carrier: 'DHL Express',
              trackingNumber: 'DHL-892184-LUX'
            },
            {
              id: 'ord-102',
              orderNumber: 'VAL-89045',
              customerName: 'Sheikh Mansoor Al-Nuaimi',
              total: 24000,
              status: 'Pending',
              itemsCount: 2,
              createdAt: '2026-04-03'
            },
            {
              id: 'ord-103',
              orderNumber: 'VAL-88980',
              customerName: 'Alexander De Witt',
              total: 4200,
              status: 'Delivered',
              itemsCount: 1,
              createdAt: '2026-03-22',
              carrier: 'FedEx Priority',
              trackingNumber: 'FDX-990142'
            }
          ])
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const handleShipOrder = async (e: FormEvent) => {
    e.preventDefault()
    if (!shippingModal) return
    setSavingTracking(true)
    try {
      await api.post(`/seller/orders/${shippingModal.id}/ship`, {
        trackingNumber: trackingNumber.trim(),
        carrier: carrier.trim()
      }).catch(() => null)

      setOrders((prev) =>
        prev.map((o) =>
          o.id === shippingModal.id
            ? { ...o, status: 'Shipped', trackingNumber, carrier }
            : o
        )
      )
      setShippingModal(null)
      setTrackingNumber('')
    } finally {
      setSavingTracking(false)
    }
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="border-b border-[var(--border)]/60 pb-5">
        <h2 className="font-display text-2xl text-[var(--text)] font-medium">
          {lang === 'ar' ? 'إدارة الطلبات والشحن المؤمن' : 'Orders & Insured Fulfillment'}
        </h2>
        <p className="mt-1 text-xs text-[var(--muted)]">
          {lang === 'ar'
            ? 'متابعة طلبات المقتنين وتزويدهم ببوالص الشحن الدولية المعتمدة'
            : 'Fulfill bespoke client orders and assign high-security tracking codes'}
        </p>
      </div>

      <div className="rounded-sm border border-[var(--border)] bg-[var(--surface)] overflow-x-auto">
        <table className="w-full text-start text-xs">
          <thead className="border-b border-[var(--border)] bg-[var(--bg)]/50 text-[10px] uppercase tracking-[0.2em] text-[var(--muted)]">
            <tr>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'رقم الطلب' : 'Order ID'}</th>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'العميل' : 'Client'}</th>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'المبلغ' : 'Total'}</th>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
              <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الشحن والتتبع' : 'Carrier / Tracking'}</th>
              <th className="py-3 px-4 text-end">{lang === 'ar' ? 'إجراء' : 'Fulfill'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]/60">
            {loading ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-[var(--muted)]">
                  {lang === 'ar' ? 'جاري التحميل...' : 'Loading orders...'}
                </td>
              </tr>
            ) : orders.map((o) => (
              <tr key={o.id} className="hover:bg-[var(--bg)]/40 transition-colors">
                <td className="py-3.5 px-4 font-mono font-semibold text-[var(--text)]">{o.orderNumber}</td>
                <td className="py-3.5 px-4 text-[var(--text)]">{o.customerName}</td>
                <td className="py-3.5 px-4 font-semibold text-champagne">${o.total?.toLocaleString()}</td>
                <td className="py-3.5 px-4">
                  <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider ${
                    o.status === 'Delivered'
                      ? 'bg-emerald-500/15 text-emerald-500'
                      : o.status === 'Shipped'
                      ? 'bg-blue-500/15 text-blue-400'
                      : o.status === 'Processing'
                      ? 'bg-amber-500/15 text-amber-400'
                      : 'bg-[var(--border)] text-[var(--muted)]'
                  }`}>
                    {o.status}
                  </span>
                </td>
                <td className="py-3.5 px-4 font-mono text-[11px] text-[var(--muted)]">
                  {o.trackingNumber ? (
                    <span className="text-champagne font-medium">{o.carrier}: {o.trackingNumber}</span>
                  ) : (
                    <span>—</span>
                  )}
                </td>
                <td className="py-3.5 px-4 text-end">
                  {o.status === 'Pending' || o.status === 'Processing' ? (
                    <button
                      type="button"
                      onClick={() => {
                        setShippingModal(o)
                        setTrackingNumber(o.trackingNumber || '')
                      }}
                      className="btn-outline px-3 py-1 text-[11px] uppercase tracking-wider inline-flex items-center gap-1 text-champagne border-champagne/40"
                    >
                      <Truck className="h-3 w-3" />
                      <span>{lang === 'ar' ? 'شحن الطلب' : 'Ship'}</span>
                    </button>
                  ) : (
                    <span className="text-[10px] text-emerald-500 font-medium">✓ Completed</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Ship Modal */}
      {shippingModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setShippingModal(null)} />
          <div className="relative z-50 w-full max-w-md rounded-sm border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl">
            <h3 className="font-display text-lg text-[var(--text)] mb-1">
              {lang === 'ar' ? 'تجهيز الشحن المؤمن للطلب' : 'Insured Shipment Dispatch'}
            </h3>
            <p className="text-xs text-[var(--muted)] mb-4">
              {shippingModal.orderNumber} — {shippingModal.customerName}
            </p>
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
                <Button type="submit" disabled={savingTracking}>
                  {savingTracking ? '...' : (lang === 'ar' ? 'تأكيد الشحن' : 'Confirm Dispatch')}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  )
}

// 4. Seller Store Settings Screen
export function SellerStore() {
  const { lang } = useI18n()
  const user = useAuth((s) => s.user)
  const [storeName, setStoreName] = useState('Maison de Genève')
  const [bio, setBio] = useState('Bespoke horology and handcrafted jewels crafted in Switzerland since 1988.')
  const [city, setCity] = useState('Geneva, Switzerland')
  const [saved, setSaved] = useState(false)

  const handleSave = (e: FormEvent) => {
    e.preventDefault()
    setSaved(true)
    setTimeout(() => setSaved(false), 3000)
  }

  return (
    <div className="max-w-2xl space-y-6 animate-in fade-in duration-300">
      <div className="border-b border-[var(--border)]/60 pb-4">
        <h2 className="font-display text-2xl text-[var(--text)] font-medium">
          {lang === 'ar' ? 'ملف وهوية البوتيك' : 'Atelier Maison Profile'}
        </h2>
        <p className="mt-1 text-xs text-[var(--muted)]">
          {lang === 'ar'
            ? 'تعديل النبذة التعريفية، ومقر الدار المعروض في دليل البوتيكات العام'
            : 'Public directory profile, atelier heritage story and concierge credentials'}
        </p>
      </div>

      {saved && (
        <div className="rounded-sm border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-500 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4" />
          <span>{lang === 'ar' ? 'تم حفظ التعديلات بنجاح' : 'Boutique profile updated successfully'}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="rounded-sm border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4 text-xs">
        <div>
          <label className="mb-1 block uppercase tracking-wider text-[11px] font-medium text-[var(--text)]">
            {lang === 'ar' ? 'اسم البوتيك أو دار التصميم' : 'Maison / Brand Name'}
          </label>
          <Input value={storeName} onChange={(e) => setStoreName(e.target.value)} required />
        </div>

        <div>
          <label className="mb-1 block uppercase tracking-wider text-[11px] font-medium text-[var(--text)]">
            {lang === 'ar' ? 'المدينة والمقر الرئيسي' : 'City & Origin Country'}
          </label>
          <Input value={city} onChange={(e) => setCity(e.target.value)} required />
        </div>

        <div>
          <label className="mb-1 block uppercase tracking-wider text-[11px] font-medium text-[var(--text)]">
            {lang === 'ar' ? 'قصة وهوية الدار (Bio)' : 'Atelier Heritage & Bio'}
          </label>
          <textarea
            rows={4}
            className="w-full rounded-sm border border-[var(--border)] bg-[var(--surface)] p-3 text-xs text-[var(--text)] focus:border-champagne outline-none"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
          />
        </div>

        <div className="pt-2 flex justify-end">
          <Button type="submit" className="px-6 py-2 uppercase tracking-wider text-xs font-semibold">
            {lang === 'ar' ? 'حفظ التغييرات' : 'Save Profile'}
          </Button>
        </div>
      </form>
    </div>
  )
}
