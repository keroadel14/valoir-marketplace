import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter, Route, Routes, Link, useNavigate } from 'react-router-dom'
import { ScrollToTop } from '@/components/common/ScrollToTop'
import { useWishlist } from '@/stores/wishlist'
import { loadPhotoManifest } from '@/utils/productImages'
import { WishlistPage } from '@/pages/buyer/WishlistPage'
import { renderWithProviders } from './utils'

function BackButton() {
  const navigate = useNavigate()
  return <button type="button" onClick={() => navigate(-1)}>back</button>
}

function renderRoutes(initial = '/shop') {
  return render(
    <MemoryRouter initialEntries={[initial]}>
      <ScrollToTop />
      <Routes>
        <Route path="/shop" element={<div><Link to="/product/demo-fashion-001">open product</Link><Link to="/shop?q=silk">search</Link><Link to="/legal/faq#returns">faq section</Link></div>} />
        <Route path="/product/:slug" element={<BackButton />} />
        <Route path="/legal/faq" element={<p>faq</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('new pages open at the top', () => {
  let scrollTo: ReturnType<typeof vi.fn>
  beforeEach(() => {
    scrollTo = vi.fn()
    window.scrollTo = scrollTo as unknown as typeof window.scrollTo
  })

  it('scrolls to the top when a product is opened', () => {
    renderRoutes()
    scrollTo.mockClear()
    fireEvent.click(screen.getByText('open product'))
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'instant' })
  })

  it('leaves the position alone when going back, so the list is where you left it', () => {
    renderRoutes()
    fireEvent.click(screen.getByText('open product'))
    scrollTo.mockClear()
    fireEvent.click(screen.getByText('back'))
    expect(screen.getByText('open product')).toBeInTheDocument()
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('does not jump when only the search or filters change on the same page', () => {
    renderRoutes()
    scrollTo.mockClear()
    fireEvent.click(screen.getByText('search'))
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('keeps #section links going to their section', () => {
    renderRoutes()
    scrollTo.mockClear()
    fireEvent.click(screen.getByText('faq section'))
    expect(scrollTo).not.toHaveBeenCalled()
  })
})

describe('wishlist shows the product picture', () => {
  beforeEach(async () => {
    useWishlist.setState({ items: [] })
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ['p001', 'amber-and-fig-candle-set'] }))
    await loadPhotoManifest()
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    useWishlist.setState({ items: [] })
  })

  it('uses the real photo for an item saved before photos were stored', () => {
    useWishlist.setState({ items: [{ productId: 'x1', title: 'Silk Tailored Blazer in Midnight Black', price: 900, slug: 'demo-fashion-001', imageUrl: '/images/products/p001.svg' }] })
    renderWithProviders(<WishlistPage />)
    const img = screen.getByAltText('Silk Tailored Blazer in Midnight Black') as HTMLImageElement
    expect(img.getAttribute('src')).toBe('/images/products/p001.jpg')
  })

  it('uses the photo of a seller product that has one', () => {
    useWishlist.setState({ items: [{ productId: 'x2', title: 'Amber & Fig Candle Set', price: 80, slug: 'amber-and-fig-candle-set', imageUrl: '/images/products/p050.svg', photoUrl: '/images/products/amber-and-fig-candle-set.jpg' }] })
    renderWithProviders(<WishlistPage />)
    expect((screen.getByAltText('Amber & Fig Candle Set') as HTMLImageElement).getAttribute('src')).toBe('/images/products/amber-and-fig-candle-set.jpg')
  })

  it('falls back to the illustration when there is no photo', () => {
    useWishlist.setState({ items: [{ productId: 'x3', title: 'Plain Thing', price: 10, slug: 'plain-thing', imageUrl: '/images/products/p010.svg' }] })
    renderWithProviders(<WishlistPage />)
    const img = screen.getByAltText('Plain Thing') as HTMLImageElement
    expect(img.getAttribute('src')).toBe('/images/products/p010.svg')
    fireEvent.error(img)
    expect(screen.getByRole('img', { name: 'Plain Thing' }).tagName).toBe('DIV')
  })

  it('saving from a product card stores the photo too', async () => {
    const { ProductCard } = await import('@/components/product/ProductCard')
    renderWithProviders(<ProductCard product={{ id: 'p-1', slug: 'demo-fashion-001', title: 'x', basePrice: 900, brand: '', isFeatured: false } as never} />)
    fireEvent.click(screen.getByRole('button', { name: /add to wishlist|إضافة للمفضلة/i }))
    expect(useWishlist.getState().items[0]).toMatchObject({ photoUrl: '/images/products/p001.jpg', imageUrl: '/images/products/p001.svg' })
  })
})