import { useMemo, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, BadgeCheck, Check, ChevronLeft, ChevronRight, Plus, Search, Store } from 'lucide-react'
import { useI18n } from '@/i18n'
import { catalogApi } from '@/api/catalog'
import { followsApi } from '@/api/follows'
import { useAuth } from '@/stores/auth'
import { getProductDisplay } from '@/utils/productImages'
import { ProductCard } from '@/components/product/ProductCard'
import { ProductImage } from '@/components/product/ProductImage'
import { DemoDataBanner } from '@/components/ui/DemoDataBanner'
import { EmptyBlock, Skeleton } from '@/components/dashboard/ui'
import { LogoMark } from '@/components/brand/Logo'

function PageHero({ eyebrow, title, text, children }: { eyebrow?: string; title: string; text?: string; children?: React.ReactNode }) {
  return (
    <section className="hero">
      <div className="container-lux relative py-12 text-center md:py-16">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1 className="text-on-dark mt-2 font-display text-4xl font-semibold md:text-5xl">{title}</h1>
        {text && <p className="text-on-dark-muted mx-auto mt-3 max-w-2xl text-sm md:text-base">{text}</p>}
        {children}
      </div>
    </section>
  )
}

// ── Boutique directory — derived from the real catalogue (there is no "list boutiques" endpoint) ───────
export function SellersPage() {
  const { t, lang } = useI18n()
  const ar = lang === 'ar'
  const [search, setSearch] = useState('')
  const q = useQuery({ queryKey: ['boutiques-directory'], queryFn: () => catalogApi.boutiques() })
  const list = useMemo(() => {
    const s = search.trim().toLowerCase()
    return (q.data?.boutiques ?? []).filter((b) => !s || b.name.toLowerCase().includes(s))
  }, [q.data, search])

  return (
    <div>
      {q.data?.source === 'demo' && <DemoDataBanner />}
      <PageHero eyebrow={t.directory.curated} title={t.nav.sellers} text={ar ? 'بوتيكات مستقلة يعرض كل منها قطعه على فالوار.' : 'Independent boutiques, each showing its pieces on VALOIR.'}>
        <label className="search-field mx-auto mt-6 !h-12 max-w-md" style={{ background: 'rgba(255,255,255,.08)', borderColor: 'rgba(255,255,255,.18)' }}>
          <Search className="h-4 w-4" style={{ color: 'var(--gold-light)' }} />
          <input className="!text-white" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={ar ? 'ابحث عن بوتيك…' : 'Search boutiques…'} aria-label={ar ? 'ابحث عن بوتيك' : 'Search boutiques'} />
        </label>
      </PageHero>

      <div className="container-lux mt-10">
        {q.isLoading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-64 w-full !rounded-[18px]" />)}</div>
        ) : list.length === 0 ? (
          <EmptyBlock icon={<Store className="h-6 w-6" />} title={ar ? 'لا توجد بوتيكات' : 'No boutiques found'} text={search ? (ar ? 'جرّب كلمة بحث أخرى.' : 'Try a different search.') : (ar ? 'ستظهر البوتيكات هنا عند نشر منتجاتها.' : 'Boutiques appear here once they publish products.')} />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((b) => (
              <Link key={b.slug} to={`/sellers/${b.slug}`} className="card group block overflow-hidden transition hover:-translate-y-1 hover:border-[color:var(--gold)]">
                <div className="grid grid-cols-3 gap-px" style={{ background: 'var(--border)' }}>
                  {[0, 1, 2].map((i) => {
                    const p = b.sample[i]
                    return <div key={i} className="aspect-square" style={{ background: 'var(--surface-2)' }}>{p && <ProductImage src={getProductDisplay(p).photoUrl} fallback={getProductDisplay(p).imageUrl} alt={p.title} className="h-full w-full object-cover" />}</div>
                  })}
                </div>
                <div className="flex items-center gap-4 p-5">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl" style={{ background: 'var(--sb-bg)' }}><LogoMark size={26} /></span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-lg font-semibold">{b.name}</p>
                    <p className="text-xs" style={{ color: 'var(--muted)' }}>{b.productCount} {ar ? 'قطعة' : b.productCount === 1 ? 'piece' : 'pieces'}</p>
                  </div>
                  <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1 rtl:rotate-180 rtl:group-hover:-translate-x-1" style={{ color: 'var(--accent)' }} />
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

/** Follow / Following toggle. Signed-out visitors are sent to sign in. Uses GET/POST/DELETE /buyer/follows. */
function FollowButton({ boutiqueId, demo }: { boutiqueId: string; demo?: boolean }) {
  const { lang } = useI18n()
  const ar = lang === 'ar'
  const user = useAuth((s) => s.user)
  const qc = useQueryClient()
  const follows = useQuery({ queryKey: ['my-follows'], queryFn: followsApi.list, enabled: !!user && !demo, retry: false })
  const following = !!follows.data?.some((f) => f.boutiqueId === boutiqueId)
  const toggle = useMutation({
    mutationFn: () => (following ? followsApi.unfollow(boutiqueId) : followsApi.follow(boutiqueId)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['my-follows'] }),
  })
  if (demo) return null
  if (!user) return <Link to="/login" className="btn-gold mt-4 px-6 py-2.5 text-sm sm:mt-0 sm:ms-auto"><Plus className="h-4 w-4" />{ar ? 'تابع' : 'Follow'}</Link>
  if (!user.roles.includes('Buyer')) return null
  return (
    <button type="button" aria-pressed={following} disabled={toggle.isPending || follows.isLoading} onClick={() => toggle.mutate()}
      className={`${following ? 'btn-outline text-on-dark' : 'btn-gold'} mt-4 px-6 py-2.5 text-sm sm:mt-0 sm:ms-auto`}
      style={following ? { border: '1px solid rgba(255,255,255,.3)' } : undefined}>
      {following ? <><Check className="h-4 w-4" />{ar ? 'تتابعه' : 'Following'}</> : <><Plus className="h-4 w-4" />{ar ? 'تابع' : 'Follow'}</>}
    </button>
  )
}

// ── Public boutique page: GET /catalog/boutiques/{slug} + GET /catalog/products?boutiqueSlug= ───────────
export function BoutiquePage() {
  const { slug = '' } = useParams()
  const { t, lang } = useI18n()
  const ar = lang === 'ar'
  const [page, setPage] = useState(1)
  const [sort, setSort] = useState<'newest' | 'featured' | 'price_asc' | 'price_desc'>('newest')
  const boutique = useQuery({ queryKey: ['boutique', slug], queryFn: () => catalogApi.boutique(slug), enabled: !!slug })
  const products = useQuery({ queryKey: ['boutique-products', slug, page, sort], queryFn: () => catalogApi.list({ seller: slug, page, pageSize: 12, sort }), enabled: !!slug })

  if (boutique.isLoading) {
    return <div className="container-lux py-16"><Skeleton className="h-40 w-full !rounded-3xl" /></div>
  }
  const b = boutique.data
  if (!b) {
    return (
      <div className="container-lux py-20">
        <EmptyBlock icon={<Store className="h-6 w-6" />} title={ar ? 'البوتيك غير موجود' : 'Boutique not found'} text={ar ? 'قد يكون الرابط خاطئاً أو أن البوتيك غير معتمد بعد.' : 'The link may be wrong or the boutique is not approved yet.'}
          action={<Link to="/sellers" className="btn-gold px-6 py-2.5">{t.nav.sellers}</Link>} />
      </div>
    )
  }
  const since = b.approvedAt ? new Date(b.approvedAt).getFullYear() : null
  const data = products.data

  return (
    <div>
      {(b.isDemo || data?.source === 'demo') && <DemoDataBanner />}
      <section className="hero">
        <div className="container-lux relative flex flex-col items-center gap-5 py-12 text-center sm:flex-row sm:text-start md:py-16">
          <span className="grid h-24 w-24 shrink-0 place-items-center rounded-3xl" style={{ background: 'var(--sb-bg)', border: '1px solid rgba(255,255,255,.12)' }}><LogoMark size={52} /></span>
          <div className="min-w-0">
            <p className="eyebrow">{ar ? 'بوتيك' : 'Boutique'}</p>
            <h1 className="text-on-dark mt-1 font-display text-4xl font-semibold md:text-5xl">{b.storeName}</h1>
            <p className="text-on-dark-muted mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm sm:justify-start">
              <span className="inline-flex items-center gap-1.5"><BadgeCheck className="h-4 w-4" style={{ color: 'var(--gold-light)' }} />{ar ? 'بوتيك معتمد' : 'Verified boutique'}</span>
              {since && <span>{ar ? `على فالوار منذ ${since}` : `On VALOIR since ${since}`}</span>}
              <span>{b.productCount} {ar ? 'قطعة منشورة' : 'published pieces'}</span>
            </p>
          </div>
          <FollowButton boutiqueId={b.id} demo={b.isDemo} />
        </div>
      </section>

      <div className="container-lux mt-10">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h2 className="section-title !text-2xl">{ar ? 'قطع البوتيك' : 'Pieces'}</h2>
          <select className="input !w-auto !rounded-full !py-2 text-[13px]" value={sort} aria-label={t.shop.sort} onChange={(e) => { setSort(e.target.value as typeof sort); setPage(1) }}>
            <option value="newest">{t.shop.newest}</option><option value="featured">{t.shop.featured}</option><option value="price_asc">{t.shop.priceAsc}</option><option value="price_desc">{t.shop.priceDesc}</option>
          </select>
        </div>
        {products.isLoading ? (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="aspect-[4/5] w-full !rounded-[18px]" />)}</div>
        ) : !data || data.items.length === 0 ? (
          <EmptyBlock title={ar ? 'لا توجد قطع منشورة بعد' : 'No published pieces yet'} />
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">{data.items.map((p) => <ProductCard key={p.id} product={p} />)}</div>
        )}
        {data && data.totalPages > 1 && (
          <div className="mt-10 flex items-center justify-center gap-3">
            <button type="button" className="tb-btn" disabled={page <= 1} aria-label={ar ? 'السابق' : 'Previous page'} onClick={() => setPage((p) => p - 1)}>{ar ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}</button>
            <span className="text-sm font-semibold">{data.page} / {data.totalPages}</span>
            <button type="button" className="tb-btn" disabled={page >= data.totalPages} aria-label={ar ? 'التالي' : 'Next page'} onClick={() => setPage((p) => p + 1)}>{ar ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}</button>
          </div>
        )}
      </div>
    </div>
  )
}

// ── Categories — each links to the shop filtered by that category ───────────────────────────────────
const CATEGORY_CARDS = [
  { key: 'fashion', art: 1, en: 'Fashion & Couture', ar: 'أزياء وكوتور' },
  { key: 'leather', art: 36, en: 'Leather Goods', ar: 'الجلود الفاخرة' },
  { key: 'jewelry', art: 102, en: 'Fine Jewelry', ar: 'مجوهرات راقية' },
  { key: 'watches', art: 101, en: 'Watches', ar: 'الساعات' },
  { key: 'beauty', art: 87, en: 'Scent & Care', ar: 'عطور وعناية' },
  { key: 'home', art: 71, en: 'Living & Art', ar: 'ديكور وفنون' },
]
export function CategoriesPage() {
  const { lang } = useI18n()
  const ar = lang === 'ar'
  return (
    <div>
      <PageHero title={ar ? 'الأقسام' : 'Categories'} text={ar ? 'تصفّح القطع حسب القسم.' : 'Browse the collection by category.'} />
      <div className="container-lux mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {CATEGORY_CARDS.map((c) => (
          <Link key={c.key} to={`/shop?category=${c.key}`} className="card group overflow-hidden transition hover:-translate-y-1 hover:border-[color:var(--gold)]">
            <ProductImage src={`/images/products/p${String(c.art).padStart(3, '0')}.svg`} alt={ar ? c.ar : c.en} className="aspect-[4/3] w-full object-cover transition duration-500 group-hover:scale-[1.03]" />
            <div className="flex items-center justify-between p-5">
              <span className="font-display text-xl font-semibold">{ar ? c.ar : c.en}</span>
              <ArrowRight className="h-4 w-4 rtl:rotate-180" style={{ color: 'var(--accent)' }} />
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}

/** Brands and boutiques are the same thing on VALOIR, so /brands shows the boutique directory. */
export function BrandsPage() {
  return <Navigate to="/sellers" replace />
}

export function NotFoundPage() {
  const { t } = useI18n()
  return (
    <div className="container-lux flex min-h-[60vh] flex-col items-center justify-center py-20 text-center">
      <LogoMark size={56} className="mb-4 opacity-80" />
      <span className="eyebrow">Error 404</span>
      <h1 className="mt-2 font-display text-5xl font-semibold tracking-tight md:text-6xl">{t.directory.notFoundTitle}</h1>
      <p className="mt-4 max-w-md text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>{t.directory.notFoundText}</p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link to="/" className="btn-gold px-6 py-2.5">{t.directory.returnHome}</Link>
        <Link to="/shop" className="btn-outline px-6 py-2.5">{t.directory.exploreCatalog}</Link>
      </div>
    </div>
  )
}
