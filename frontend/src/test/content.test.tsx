import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes, useLocation } from 'react-router-dom'
import { AxiosError, type AxiosResponse } from 'axios'
import { renderWithProviders } from './utils'
import { categoryOf, matchesCategory } from '@/utils/category'
import { getProductDisplay } from '@/utils/productImages'

vi.mock('@/api/client', async () => {
  const actual = await vi.importActual<typeof import('@/api/client')>('@/api/client')
  return { ...actual, api: { get: vi.fn() } }
})
import { api } from '@/api/client'
import { catalogApi } from '@/api/catalog'
import { AboutPage } from '@/pages/public/AboutPage'
import { PrivacyPage, TermsPage, ShippingPage, ReturnsPage, FaqPage, ContactPage } from '@/pages/legal/LegalPages'
import { SellersPage, BoutiquePage, BrandsPage, CategoriesPage } from '@/pages/public/SimplePages'

const get = vi.mocked(api.get)
const httpError = (status: number) => { const e = new AxiosError('x'); e.response = { status, data: {} } as AxiosResponse; return e }
beforeEach(() => { vi.clearAllMocks(); localStorage.clear() })

describe('product display (catalogue copy must never replace real products)', () => {
  it('uses the curated copy only for seeded demo slugs', () => {
    const d = getProductDisplay({ slug: 'demo-fashion-001', title: 'Whatever the seed called it' })
    expect(d.imageUrl).toBe('/images/products/p001.svg')
    expect(d.description).toBeTruthy()
  })

  it('keeps a real product\'s own title, brand and description even when its slug has a number', () => {
    const d = getProductDisplay({ id: 'x', slug: 'royal-chronograph-41mm', title: 'Royal Chronograph 41mm', brand: 'My Atelier', description: 'Hand-finished steel case.' })
    expect(d.title).toBe('Royal Chronograph 41mm')
    expect(d.brand).toBe('My Atelier')
    expect(d.description).toBe('Hand-finished steel case.')
    expect(d.imageUrl).toMatch(/^\/images\/products\/p\d{3}\.svg$/) // a local illustration, never a remote photo
  })

  it('does not invent a description for a real product that has none, and the picture is stable', () => {
    const a = getProductDisplay({ id: '1', slug: 'plain-scarf', title: 'Plain Scarf' })
    const b = getProductDisplay({ id: '1', slug: 'plain-scarf', title: 'Plain Scarf' })
    expect(a.description).toBe('')
    expect(a.imageUrl).toBe(b.imageUrl)
  })

  it('never shows a real-world trademark as the brand of demo items', () => {
    const real = ['Hermès', 'Chanel', 'Cartier', 'Patek Philippe', 'Louis Vuitton', 'Rolex', 'Gucci', 'Prada']
    for (let n = 1; n <= 120; n++) {
      const brand = getProductDisplay({ slug: `demo-fashion-${String(n).padStart(3, '0')}` }).brand
      expect(real.some((r) => brand.includes(r))).toBe(false)
    }
  })
})

describe('illustration choice', () => {
  const titleOf = (url: string) => {
    const n = Number(url.match(/p(\d{3})\.svg/)![1])
    return getProductDisplay({ slug: `demo-fashion-${String(n).padStart(3, '0')}` }).title
  }
  it.each([
    ['Silk Evening Cape', /coat|cape|jacket|blazer|trench|vest|overshirt|tuxedo/i],
    ['Hand-set Emerald Ring', /\bring\b|signet|eternity|band\b/i],
    ['Ceramic Vase — Limited', /vase/i],
    ['Leather Weekender', /tote|briefcase|duffle|weekender|satchel|\bbag\b/i],
  ])('a product called "%s" gets an illustration of the same kind of object', (title, rx) => {
    const d = getProductDisplay({ id: 'real-1', slug: title.toLowerCase().replace(/\W+/g, '-'), title })
    expect(titleOf(d.imageUrl)).toMatch(rx)
  })
})

describe('category inference', () => {
  it('classifies titles into the shop tabs', () => {
    expect(categoryOf('Perpetual Chronograph Watch')).toBe('watches')
    expect(categoryOf('Hand-set Emerald Ring')).toBe('jewelry')
    expect(categoryOf('Silk Evening Cape')).toBe('fashion')
    expect(categoryOf('Leather Weekender Duffle')).toBe('leather')
    expect(categoryOf('Ceramic Vase — Limited')).toBe('home')
    expect(categoryOf('Oud Eau de Parfum')).toBe('beauty')
    expect(categoryOf('Mystery Object')).toBeUndefined()
  })
  it('treats "accessories" as watches + jewelry + leather and passes everything when no category is chosen', () => {
    expect(matchesCategory('accessories', 'Pearl Drop Earrings')).toBe(true)
    expect(matchesCategory('accessories', 'Silk Evening Cape')).toBe(false)
    expect(matchesCategory(undefined, 'Anything')).toBe(true)
  })
})

describe('catalogApi category + boutique', () => {
  const apiItem = (n: number, title: string, boutique = 'Maison Lumen', slug = 'maison-lumen') => ({
    id: `i${n}`, boutiqueId: 'b1', boutiqueName: boutique, boutiqueSlug: slug, title, slug: `s${n}`, basePrice: 10 * n, isFeatured: false, createdAt: '2026-01-01', availableStock: 1,
  })
  it('filters by category client-side (the API has no category) and pages the result', async () => {
    get.mockResolvedValue({ data: { items: [apiItem(1, 'Emerald Ring'), apiItem(2, 'Silk Cape'), apiItem(3, 'Pearl Earrings')], page: 1, pageSize: 100, totalCount: 3, totalPages: 1 } })
    const res = await catalogApi.list({ category: 'jewelry', pageSize: 1, page: 2 })
    expect(res.totalCount).toBe(2)
    expect(res.items.map((p) => p.title)).toEqual(['Pearl Earrings'])
    expect(get.mock.calls[0][1]?.params).toMatchObject({ pageSize: 100, page: 1 })
  })
  it('passes the boutique slug to the API', async () => {
    get.mockResolvedValue({ data: { items: [], page: 1, pageSize: 12, totalCount: 0, totalPages: 1 } })
    await catalogApi.list({ seller: 'atelier-noor' })
    expect(get.mock.calls[0][1]?.params).toMatchObject({ boutiqueSlug: 'atelier-noor' })
  })
  it('boutique(): returns the API boutique, null on 404, demo data when the API is down', async () => {
    get.mockResolvedValueOnce({ data: { id: 'b', storeName: 'Atelier Noor', slug: 'atelier-noor', approvedAt: '2025-03-01', productCount: 4 } })
    expect((await catalogApi.boutique('atelier-noor'))?.storeName).toBe('Atelier Noor')
    get.mockRejectedValueOnce(httpError(404))
    expect(await catalogApi.boutique('nope')).toBeNull()
    get.mockRejectedValueOnce(new AxiosError('Network Error'))
    expect((await catalogApi.boutique('maison-lumen'))?.isDemo).toBe(true)
  })
  it('boutiques(): groups the real catalogue by boutique, biggest first', async () => {
    get.mockResolvedValue({ data: { items: [apiItem(1, 'A'), apiItem(2, 'B'), apiItem(3, 'C', 'Atelier Noor', 'atelier-noor')], page: 1, pageSize: 100, totalCount: 3, totalPages: 1 } })
    const { boutiques } = await catalogApi.boutiques()
    expect(boutiques.map((b) => [b.slug, b.productCount])).toEqual([['maison-lumen', 2], ['atelier-noor', 1]])
    expect(boutiques[0].sample).toHaveLength(2)
  })
})

describe('boutique pages', () => {
  const listOf = (items: unknown[]) => ({ data: { items, page: 1, pageSize: 100, totalCount: items.length, totalPages: 1 } })
  const it1 = { id: 'i1', boutiqueId: 'b1', boutiqueName: 'Maison Lumen', boutiqueSlug: 'maison-lumen', title: 'Silk Cape', slug: 'silk-cape', basePrice: 100, isFeatured: false, createdAt: '2026-01-01', availableStock: 1 }

  it('the directory lists real boutiques with links to their pages, and filters by name', async () => {
    get.mockResolvedValue(listOf([it1, { ...it1, id: 'i2', boutiqueName: 'Atelier Noor', boutiqueSlug: 'atelier-noor' }]))
    renderWithProviders(<SellersPage />)
    expect(await screen.findByText('Maison Lumen')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Maison Lumen/ })).toHaveAttribute('href', '/sellers/maison-lumen')
    await userEvent.type(screen.getByRole('textbox', { name: /search boutiques/i }), 'noor')
    expect(screen.queryByText('Maison Lumen')).not.toBeInTheDocument()
    expect(screen.getByText('Atelier Noor')).toBeInTheDocument()
  })

  it('a boutique page shows its details and only its products', async () => {
    get.mockImplementation(async (url: string) => {
      if (url.startsWith('/catalog/boutiques/')) return { data: { id: 'b1', storeName: 'Maison Lumen', slug: 'maison-lumen', approvedAt: '2024-05-01T00:00:00Z', productCount: 1 } }
      return listOf([it1])
    })
    renderWithProviders(<Routes><Route path="/sellers/:slug" element={<BoutiquePage />} /></Routes>, { route: '/sellers/maison-lumen' })
    expect(await screen.findByRole('heading', { name: 'Maison Lumen' })).toBeInTheDocument()
    expect(screen.getByText(/since 2024/i)).toBeInTheDocument()
    expect(await screen.findByText('Silk Cape')).toBeInTheDocument()
    const productCall = get.mock.calls.find((c) => c[0] === '/catalog/products')!
    expect(productCall[1]?.params).toMatchObject({ boutiqueSlug: 'maison-lumen' })
  })

  it('an unknown boutique shows a not-found state with a way back', async () => {
    get.mockRejectedValue(httpError(404))
    renderWithProviders(<Routes><Route path="/sellers/:slug" element={<BoutiquePage />} /></Routes>, { route: '/sellers/ghost' })
    expect(await screen.findByText(/boutique not found/i)).toBeInTheDocument()
  })

  it('/brands redirects to the boutique directory', async () => {
    const Where = () => <div data-testid="at">{useLocation().pathname}</div>
    get.mockResolvedValue(listOf([]))
    renderWithProviders(<><Routes><Route path="/brands" element={<BrandsPage />} /><Route path="/sellers" element={<Where />} /></Routes></>, { route: '/brands' })
    await waitFor(() => expect(screen.getByTestId('at')).toHaveTextContent('/sellers'))
  })

  it('every category card links to the shop with its category', () => {
    renderWithProviders(<CategoriesPage />)
    const hrefs = screen.getAllByRole('link').map((a) => a.getAttribute('href'))
    expect(hrefs).toEqual(expect.arrayContaining(['/shop?category=fashion', '/shop?category=jewelry', '/shop?category=watches', '/shop?category=leather', '/shop?category=beauty', '/shop?category=home']))
  })
})

describe('legal and about content', () => {
  const pages: [string, () => JSX.Element][] = [['privacy', PrivacyPage], ['terms', TermsPage], ['shipping', ShippingPage], ['returns', ReturnsPage], ['faq', FaqPage], ['contact', ContactPage], ['about', AboutPage]]
  it.each(pages)('%s has no draft banner or placeholder text, in English and Arabic', (_name, Page) => {
    for (const lang of ['en', 'ar']) {
      localStorage.setItem('valoir_lang', lang)
      const { container, unmount } = renderWithProviders(<Page />)
      const text = container.textContent ?? ''
      expect(text.length).toBeGreaterThan(200)
      expect(text).not.toMatch(/placeholder|pending legal review|draft|\[.*\]|TODO|lorem/i)
      unmount()
    }
  })
  it('states plainly that this is a demonstration (no invented company)', () => {
    renderWithProviders(<TermsPage />)
    expect(screen.getByText(/demonstration marketplace/i)).toBeInTheDocument()
  })
  it('contact explains that no inbox is monitored when no email is configured', () => {
    renderWithProviders(<ContactPage />)
    expect(screen.getByText(/no support inbox is monitored/i)).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /@/ })).not.toBeInTheDocument()
  })
  it('about links to the shop and the boutiques', () => {
    renderWithProviders(<AboutPage />)
    expect(screen.getByRole('link', { name: /shop now/i })).toHaveAttribute('href', '/shop')
    expect(screen.getByRole('link', { name: /meet the boutiques/i })).toHaveAttribute('href', '/sellers')
  })
})
