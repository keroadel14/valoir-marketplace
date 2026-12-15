import { DemoDataBanner } from '@/components/ui/DemoDataBanner'
import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { LayoutGrid, List, SlidersHorizontal, X, ChevronLeft, ChevronRight } from 'lucide-react'
import { useI18n } from '@/i18n'
import { catalogApi } from '@/api/catalog'
import { ProductCard } from '@/components/product/ProductCard'
import { FilterSidebar } from '@/components/filters/FilterSidebar'
import { Skeleton, EmptyBlock } from '@/components/dashboard/ui'
import { Button } from '@/components/ui/Button'
import type { ProductFilters } from '@/types'

const CATEGORY_TABS = [
  { key: undefined, en: 'All Pieces', ar: 'كل القطع' },
  { key: 'jewelry', en: 'Haute Joaillerie', ar: 'المجوهرات الراقية' },
  { key: 'fashion', en: 'Silks & Couture', ar: 'أزياء وكوتور' },
  { key: 'leather', en: 'Leather Goods', ar: 'الجلود الفاخرة' },
  { key: 'watches', en: 'Horlogerie', ar: 'الساعات النادرة' },
  { key: 'beauty', en: 'Scent & Care', ar: 'عطور وعناية' },
  { key: 'home', en: 'Living & Art', ar: 'ديكور وفنون' },
]

export function ShopPage() {
  const { t, lang } = useI18n()
  const isAr = lang === 'ar'
  const [params, setParams] = useSearchParams()
  const [mobileFilters, setMobileFilters] = useState(false)

  const initialCat = params.get('category')?.toLowerCase() || undefined

  const [filters, setFilters] = useState<ProductFilters>({
    search: params.get('q') || undefined,
    category: initialCat,
    featuredOnly: params.get('featured') ? true : undefined,
    page: 1,
    pageSize: 12,
    sort: (params.get('sort') as ProductFilters['sort']) || 'newest',
  })

  // The header search / category links change the URL while this page is already mounted.
  const urlQ = params.get('q') || undefined
  const urlCat = params.get('category')?.toLowerCase() || undefined
  const urlSort = (params.get('sort') as ProductFilters['sort']) || undefined
  useEffect(() => {
    setFilters((f) => ({ ...f, search: urlQ, category: urlCat ?? f.category, sort: urlSort ?? f.sort, page: 1 }))
  }, [urlQ, urlCat, urlSort])

  const [view, setView] = useState<'grid' | 'list'>('grid')
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['shop', filters],
    queryFn: () => catalogApi.list(filters),
  })

  const activeChips = useMemo(() => {
    const chips: { key: string; label: string; clear: () => void }[] = []
    if (filters.brand) {
      chips.push({
        key: 'brand',
        label: `${isAr ? 'العلامة' : 'Brand'}: ${filters.brand}`,
        clear: () => setFilters((f) => ({ ...f, brand: undefined })),
      })
    }
    if (filters.category) {
      const tab = CATEGORY_TABS.find((t) => t.key === filters.category)
      chips.push({
        key: 'cat',
        label: tab ? (isAr ? tab.ar : tab.en) : filters.category,
        clear: () => {
          setFilters((f) => ({ ...f, category: undefined, page: 1 }))
          setParams((p) => {
            p.delete('category')
            return p
          })
        },
      })
    }
    if (filters.featuredOnly) {
      chips.push({
        key: 'feat',
        label: isAr ? 'المختارات المميزة' : 'Featured Editions',
        clear: () => setFilters((f) => ({ ...f, featuredOnly: undefined })),
      })
    }
    if (filters.search) {
      chips.push({
        key: 'search',
        label: `"${filters.search}"`,
        clear: () => {
          setFilters((f) => ({ ...f, search: undefined, page: 1 }))
          setParams((p) => {
            p.delete('q')
            return p
          })
        },
      })
    }
    return chips
  }, [filters, isAr, setParams])

  const handleCategorySelect = (catKey?: string) => {
    setFilters((prev) => ({ ...prev, category: catKey, page: 1 }))
    setParams((prev) => {
      if (catKey) prev.set('category', catKey)
      else prev.delete('category')
      return prev
    })
  }

  const sortOptions: [NonNullable<ProductFilters['sort']>, string][] = [
    ['newest', t.shop.newest], ['featured', t.shop.featured], ['price_asc', t.shop.priceAsc], ['price_desc', t.shop.priceDesc],
  ]
  const reset = () => { setFilters({ page: 1, pageSize: 12, sort: 'newest' }); setParams({}) }

  return (
    <div>
      {data?.source === 'demo' && <DemoDataBanner />}

      <section className="hero">
        <div className="container-lux relative py-12 md:py-16">
          <nav aria-label="Breadcrumb" className="text-on-dark-muted mb-4 flex items-center gap-2 text-xs">
            <a href="/" className="hover:underline">{t.nav.home}</a><span>›</span><span style={{ color: 'var(--gold-light)' }}>{t.shop.title}</span>
          </nav>
          <h1 className="text-on-dark font-display text-4xl font-semibold md:text-5xl">{isAr ? 'تسوّق مجموعتنا' : 'Shop Our Collection'}</h1>
          <p className="text-on-dark-muted mt-2 text-sm md:text-base">{isAr ? 'جودة عالية وأناقة لا تنتهي.' : 'Premium quality. Timeless style.'}</p>
        </div>
      </section>

      <div className="container-lux mt-8 grid gap-8 lg:grid-cols-[260px_1fr]">
        <div className="card hidden h-fit p-5 lg:sticky lg:top-24 lg:block"><FilterSidebar filters={filters} onChange={setFilters} /></div>

        <div className="min-w-0">
          {/* Category tabs */}
          <div className="-mx-1 mb-5 flex gap-2 overflow-x-auto px-1 pb-1" role="tablist" aria-label={t.shop.category}>
            {CATEGORY_TABS.map((tab) => {
              const on = (filters.category ?? undefined) === tab.key
              return (
                <button key={tab.en} type="button" role="tab" aria-selected={on} className={`chip shrink-0 ${on ? 'is-active' : ''}`} onClick={() => handleCategorySelect(tab.key)}>{isAr ? tab.ar : tab.en}</button>
              )
            })}
          </div>

          {/* Toolbar */}
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-semibold" aria-live="polite">{data ? `${data.totalCount} ${isAr ? 'منتج' : 'Products'}` : '…'}</p>
            <div className="flex items-center gap-2">
              <button type="button" className="btn-outline px-4 py-2 text-[13px] lg:hidden" onClick={() => setMobileFilters(true)}><SlidersHorizontal className="h-4 w-4" />{t.shop.filters}</button>
              <label className="flex items-center gap-2 text-[13px]">
                <span className="hidden sm:inline" style={{ color: 'var(--muted)' }}>{t.shop.sort}:</span>
                <select className="input !w-auto !rounded-full !py-2 text-[13px]" value={filters.sort} aria-label={t.shop.sort}
                  onChange={(e) => setFilters({ ...filters, sort: e.target.value as ProductFilters['sort'], page: 1 })}>
                  {sortOptions.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </select>
              </label>
              <div className="hidden overflow-hidden rounded-full border sm:flex" style={{ borderColor: 'var(--border)' }} role="group" aria-label={isAr ? 'طريقة العرض' : 'View'}>
                {([['grid', LayoutGrid], ['list', List]] as const).map(([k, Icon]) => (
                  <button key={k} type="button" aria-pressed={view === k} aria-label={k} onClick={() => setView(k)} className="grid h-9 w-10 place-items-center transition"
                    style={view === k ? { background: 'var(--gold-gradient)', color: 'var(--on-gold)' } : { color: 'var(--muted)' }}><Icon className="h-4 w-4" /></button>
                ))}
              </div>
            </div>
          </div>

          {activeChips.length > 0 && (
            <div className="mb-5 flex flex-wrap items-center gap-2">
              {activeChips.map((c) => (
                <button key={c.key} type="button" onClick={c.clear} className="chip is-active">{c.label}<X className="h-3 w-3" /></button>
              ))}
              <button type="button" className="text-xs font-semibold" style={{ color: 'var(--accent-strong)' }} onClick={reset}>{t.shop.clearAll}</button>
            </div>
          )}

          {isLoading && (
            <div className="grid grid-cols-2 gap-4 sm:gap-5 md:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="aspect-[4/5] w-full !rounded-[18px]" />)}
            </div>
          )}

          {isError && (
            <EmptyBlock title={isAr ? 'تعذّر تحميل المنتجات' : 'We could not load the products'} text={isAr ? 'حدث خطأ أثناء الاتصال بالخادم.' : 'Something went wrong while contacting the server.'}
              action={<Button onClick={() => refetch()}>{isAr ? 'إعادة المحاولة' : 'Try again'}</Button>} />
          )}

          {data && data.items.length === 0 && (
            <EmptyBlock title={t.shop.noResults} text={isAr ? 'جرّب تغيير الفلاتر أو البحث.' : 'Try changing the filters or the search.'}
              action={<Button variant="outline" onClick={reset}>{t.shop.clearAll}</Button>} />
          )}

          {data && data.items.length > 0 && (
            <div className={view === 'grid' ? 'grid grid-cols-2 gap-4 sm:gap-5 md:grid-cols-3' : 'grid grid-cols-1 gap-4 sm:grid-cols-2'}>
              {data.items.map((p) => <ProductCard key={p.id} product={p} />)}
            </div>
          )}

          {data && data.totalPages > 1 && (
            <div className="mt-10 flex items-center justify-center gap-3">
              <button type="button" className="tb-btn" disabled={filters.page === 1} aria-label={isAr ? 'السابق' : 'Previous page'}
                onClick={() => setFilters((f) => ({ ...f, page: Math.max(1, (f.page ?? 1) - 1) }))}>{isAr ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}</button>
              <span className="text-sm font-semibold">{data.page} / {data.totalPages}</span>
              <button type="button" className="tb-btn" disabled={data.page >= data.totalPages} aria-label={isAr ? 'التالي' : 'Next page'}
                onClick={() => setFilters((f) => ({ ...f, page: (f.page ?? 1) + 1 }))}>{isAr ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}</button>
            </div>
          )}
        </div>
      </div>

      {mobileFilters && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label={t.shop.filters}>
          <div className="absolute inset-0 bg-black/55" onClick={() => setMobileFilters(false)} />
          <div className="absolute inset-y-0 end-0 flex w-[88vw] max-w-sm flex-col shadow-elev" style={{ background: 'var(--surface)' }}>
            <div className="flex items-center justify-between border-b p-4" style={{ borderColor: 'var(--border)' }}>
              <span className="font-display text-lg font-semibold">{t.shop.filters}</span>
              <button type="button" className="tb-btn" onClick={() => setMobileFilters(false)} aria-label={isAr ? 'إغلاق' : 'Close'}><X className="h-4 w-4" /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-5"><FilterSidebar filters={filters} onChange={(f) => setFilters(f)} /></div>
            <div className="border-t p-4" style={{ borderColor: 'var(--border)' }}><Button className="w-full" onClick={() => setMobileFilters(false)}>{t.shop.apply}</Button></div>
          </div>
        </div>
      )}
    </div>
  )
}
