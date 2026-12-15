/**
 * Public catalog — prefers live GET /api/v1/catalog/*.
 * Demo fixtures are only used when the API is unreachable (dev offline).
 * Empty published catalog from API is treated as real empty (not replaced by demo).
 */
import type { ProductVariant } from '@/utils/variants'
import { api } from './client'
import type { ProductFilters, ProductListItem, PagedResult, PublicBoutique } from '@/types'
import { matchesCategory, CATEGORY_KEYS } from '@/utils/category'
import { getProductDisplay } from '@/utils/productImages'
import axios from 'axios'

const DEMO: ProductListItem[] = [
  { id: 'd1', boutiqueId: 'b1', title: 'Silk Evening Cape', slug: 'silk-evening-cape', basePrice: 2400, status: 'Published', isFeatured: true, createdAt: new Date().toISOString(), brand: 'Maison Lumen', rating: 4.8 },
  { id: 'd2', boutiqueId: 'b2', title: 'Hand-set Emerald Ring', slug: 'emerald-ring', basePrice: 8900, status: 'Published', isFeatured: true, createdAt: new Date().toISOString(), brand: 'Atelier Noor', rating: 4.9 },
  { id: 'd3', boutiqueId: 'b1', title: 'Cashmere Tailored Coat', slug: 'cashmere-coat', basePrice: 3200, status: 'Published', isFeatured: false, createdAt: new Date().toISOString(), brand: 'Maison Lumen', rating: 4.6 },
  { id: 'd4', boutiqueId: 'b3', title: 'Ceramic Vase — Limited', slug: 'ceramic-vase', basePrice: 680, status: 'Published', isFeatured: true, createdAt: new Date().toISOString(), brand: 'Studio Harmonia', rating: 4.7 },
  { id: 'd5', boutiqueId: 'b2', title: 'Pearl Drop Earrings', slug: 'pearl-earrings', basePrice: 1450, status: 'Published', isFeatured: false, createdAt: new Date().toISOString(), brand: 'Atelier Noor', rating: 4.5 },
  { id: 'd6', boutiqueId: 'b3', title: 'Leather Weekender', slug: 'leather-weekender', basePrice: 1100, status: 'Published', isFeatured: false, createdAt: new Date().toISOString(), brand: 'Studio Harmonia', rating: 4.4 },
]

const slugify = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
const DEMO_BOUTIQUES: Record<string, string> = { b1: 'Maison Lumen', b2: 'Atelier Noor', b3: 'Studio Harmonia' }
const demoItems = (): ProductListItem[] =>
  DEMO.map((p) => ({ ...p, brand: p.brand ?? DEMO_BOUTIQUES[p.boutiqueId], boutiqueSlug: slugify(p.brand ?? DEMO_BOUTIQUES[p.boutiqueId] ?? '') }))

function filterDemo(f: ProductFilters = {}): PagedResult<ProductListItem> {
  let items = demoItems()
  if (f.seller) items = items.filter((p) => p.boutiqueSlug === f.seller)
  if (f.category) items = items.filter((p) => matchesCategory(f.category, getProductDisplay(p).title))
  if (f.search) {
    const s = f.search.toLowerCase()
    items = items.filter((p) => p.title.toLowerCase().includes(s) || p.brand?.toLowerCase().includes(s))
  }
  if (f.brand) items = items.filter((p) => p.brand === f.brand)
  if (f.featuredOnly) items = items.filter((p) => p.isFeatured)
  if (f.minPrice != null) items = items.filter((p) => p.basePrice >= f.minPrice!)
  if (f.maxPrice != null) items = items.filter((p) => p.basePrice <= f.maxPrice!)
  if (f.rating != null) items = items.filter((p) => (p.rating ?? 0) >= f.rating!)
  if (f.sort === 'price_asc') items.sort((a, b) => a.basePrice - b.basePrice)
  if (f.sort === 'price_desc') items.sort((a, b) => b.basePrice - a.basePrice)
  if (f.sort === 'featured') items.sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured))
  const page = f.page ?? 1
  const pageSize = f.pageSize ?? 12
  const totalCount = items.length
  const slice = items.slice((page - 1) * pageSize, page * pageSize)
  return { items: slice, page, pageSize, totalCount, totalPages: Math.ceil(totalCount / pageSize) || 1 }
}

type ApiPaged<T> = { items: T[]; page: number; pageSize: number; totalCount: number; totalPages?: number }

export const catalogApi = {
  async list(filters: ProductFilters = {}): Promise<PagedResult<ProductListItem> & { source: 'api' | 'demo' }> {
    // The API cannot filter by category, so a category request reads every page and filters/pages them here.
    const clientCategory = !!filters.category
    const page = filters.page ?? 1
    const pageSize = filters.pageSize ?? 12
    try {
      type ApiItem = {
        id: string
        boutiqueId: string
        boutiqueName: string
        boutiqueSlug: string
        title: string
        slug: string
        basePrice: number
        isFeatured: boolean
        createdAt: string
        availableStock: number
      }
      const fetchPage = (p: number, size: number) =>
        api.get<ApiPaged<ApiItem>>('/catalog/products', {
          params: {
            search: filters.search,
            minPrice: filters.minPrice,
            maxPrice: filters.maxPrice,
            featuredOnly: filters.featuredOnly,
            sort: filters.sort ?? 'newest',
            page: p,
            pageSize: size,
            boutiqueSlug: filters.seller,
          },
        })
      // The API returns at most 48 products per page, so a category filter reads every page before filtering here.
      const { data } = await fetchPage(clientCategory ? 1 : page, clientCategory ? 48 : pageSize)
      if (clientCategory) {
        const pages = data.totalPages ?? Math.ceil(data.totalCount / data.pageSize)
        const rest = await Promise.all(Array.from({ length: Math.max(0, pages - 1) }, (_, i) => fetchPage(i + 2, 48)))
        for (const r of rest) data.items.push(...r.data.items)
      }
      let items: ProductListItem[] = data.items.map((p) => ({
        id: p.id,
        boutiqueId: p.boutiqueId,
        title: p.title,
        slug: p.slug,
        basePrice: p.basePrice,
        status: 'Published',
        isFeatured: p.isFeatured,
        createdAt: p.createdAt,
        brand: p.boutiqueName,
        boutiqueSlug: p.boutiqueSlug,
      }))
      if (clientCategory) {
        items = items.filter((p) => matchesCategory(filters.category, getProductDisplay(p).title))
        const totalCount = items.length
        return { items: items.slice((page - 1) * pageSize, page * pageSize), page, pageSize, totalCount, totalPages: Math.ceil(totalCount / pageSize) || 1, source: 'api' }
      }
      const totalPages = data.totalPages ?? (Math.ceil(data.totalCount / data.pageSize) || 1)
      return { items, page: data.page, pageSize: data.pageSize, totalCount: data.totalCount, totalPages, source: 'api' }
    } catch (err) {
      if (axios.isAxiosError(err) && err.response) {
        if (err.response.status < 500) {
          return { items: [], page: 1, pageSize: 12, totalCount: 0, totalPages: 1, source: 'api' }
        }
      }
      return { ...filterDemo(filters), source: 'demo' }
    }
  },

  /** One boutique from GET /catalog/boutiques/{slug}; null when it does not exist. */
  async boutique(slug: string): Promise<PublicBoutique | null> {
    try {
      const { data } = await api.get<PublicBoutique>(`/catalog/boutiques/${encodeURIComponent(slug)}`)
      return data
    } catch (err) {
      if (axios.isAxiosError(err) && err.response && err.response.status < 500) return null
      const mine = demoItems().filter((p) => p.boutiqueSlug === slug)
      if (mine.length === 0) return null
      return { id: mine[0].boutiqueId, storeName: mine[0].brand ?? slug, slug, approvedAt: null, productCount: mine.length, isDemo: true }
    }
  },

  /**
   * Boutique directory. There is no "list boutiques" endpoint, so it is derived from the published products
   * (up to 100 newest): every distinct boutique, how many of those products it has and a few of its pieces.
   */
  async boutiques(): Promise<{ boutiques: { id: string; name: string; slug: string; productCount: number; sample: ProductListItem[] }[]; source: 'api' | 'demo' }> {
    const res = await catalogApi.list({ pageSize: 100, sort: 'featured' })
    const map = new Map<string, { id: string; name: string; slug: string; productCount: number; sample: ProductListItem[] }>()
    for (const p of res.items) {
      if (!p.boutiqueSlug) continue
      const cur = map.get(p.boutiqueSlug) ?? { id: p.boutiqueId, name: p.brand ?? p.boutiqueSlug, slug: p.boutiqueSlug, productCount: 0, sample: [] }
      cur.productCount += 1
      if (cur.sample.length < 3) cur.sample.push(p)
      map.set(p.boutiqueSlug, cur)
    }
    return { boutiques: [...map.values()].sort((a, b) => b.productCount - a.productCount), source: res.source }
  },

  async getBySlug(slug: string): Promise<(ProductListItem & { description?: string; variantId?: string; isDemo?: boolean; variants?: ProductVariant[] }) | null> {
    try {
      const { data } = await api.get<{
        id: string
        boutiqueId: string
        boutiqueName: string
        title: string
        slug: string
        description?: string
        basePrice: number
        isFeatured: boolean
        createdAt: string
        variants?: ProductVariant[]
      }>(`/catalog/products/${encodeURIComponent(slug)}`)
      return {
        id: data.id,
        boutiqueId: data.boutiqueId,
        title: data.title,
        slug: data.slug,
        basePrice: data.basePrice,
        status: 'Published',
        isFeatured: data.isFeatured,
        createdAt: data.createdAt,
        brand: data.boutiqueName,
        description: data.description,
        variantId: data.variants?.[0]?.id,
        variants: data.variants ?? [],
      }
    } catch {
      const all = filterDemo({ pageSize: 100 })
      const p = all.items.find((x) => x.slug === slug || x.id === slug)
      if (!p) return null
      return {
        ...p,
        isDemo: true,
        description: undefined,
      }
    }
  },

  brands: () => ['Maison Lumen', 'Atelier Noor', 'Studio Harmonia'],
  categories: () => [...CATEGORY_KEYS] as string[],
}