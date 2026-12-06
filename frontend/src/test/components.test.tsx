import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { renderWithProviders, signIn, signOut } from './utils'
import { ProtectedRoute } from '@/components/auth/ProtectedRoute'
import { ProductCard } from '@/components/product/ProductCard'
import { useCart } from '@/stores/cart'
import type { ProductListItem } from '@/types'

const product: ProductListItem = {
  id: 'p1', boutiqueId: 'b1', title: 'Silk Evening Cape', slug: 'silk-evening-cape', basePrice: 2400,
  status: 'Published', isFeatured: false, createdAt: '2026-03-01T00:00:00Z', brand: 'Maison Lumen',
}

beforeEach(() => {
  localStorage.clear()
  useCart.setState({ items: [] })
  signOut()
})
afterEach(() => signOut())

describe('ProtectedRoute', () => {
  const tree = (
    <Routes>
      <Route path="/login" element={<div>login page</div>} />
      <Route path="/" element={<div>home</div>} />
      <Route element={<ProtectedRoute roles={['Vendor']} />}>
        <Route path="/seller" element={<div>seller area</div>} />
      </Route>
    </Routes>
  )

  it('sends guests to login', () => {
    renderWithProviders(tree, { route: '/seller' })
    expect(screen.getByText('login page')).toBeInTheDocument()
  })

  it('sends signed-in users without the role home', () => {
    signIn({ roles: ['Buyer'] })
    renderWithProviders(tree, { route: '/seller' })
    expect(screen.getByText('home')).toBeInTheDocument()
  })

  it('lets a vendor in', () => {
    signIn({ roles: ['Vendor'] })
    renderWithProviders(tree, { route: '/seller' })
    expect(screen.getByText('seller area')).toBeInTheDocument()
  })
})

describe('ProductCard', () => {
  it('links to the product page and shows price', () => {
    renderWithProviders(<ProductCard product={product} />)
    expect(screen.getAllByRole('link').some((a) => a.getAttribute('href') === '/product/silk-evening-cape')).toBe(true)
    expect(screen.getByText('$2,400')).toBeInTheDocument()
  })

  it('SHOP opens the product page instead of adding a line that cannot be ordered', async () => {
    renderWithProviders(
      <Routes>
        <Route path="/" element={<ProductCard product={product} />} />
        <Route path="/product/:slug" element={<div>pdp</div>} />
      </Routes>,
    )
    await userEvent.click(screen.getByRole('button', { name: /shop/i }))
    expect(screen.getByText('pdp')).toBeInTheDocument()
    expect(useCart.getState().items).toHaveLength(0)
  })
})

describe('cart store', () => {
  it('merges the same product+variant and computes count/subtotal', () => {
    const s = useCart.getState()
    s.add({ productId: 'p1', variantId: 'v1', title: 'A', price: 100, quantity: 1 })
    useCart.getState().add({ productId: 'p1', variantId: 'v1', title: 'A', price: 100, quantity: 2 })
    useCart.getState().add({ productId: 'p1', variantId: 'v2', title: 'A', price: 100, quantity: 1 })
    expect(useCart.getState().items).toHaveLength(2)
    expect(useCart.getState().count()).toBe(4)
    expect(useCart.getState().subtotal()).toBe(400)
  })

  it('never lets quantity drop below 1', () => {
    useCart.getState().add({ productId: 'p1', variantId: 'v1', title: 'A', price: 10, quantity: 1 })
    useCart.getState().updateQty('p1', -5, 'v1')
    expect(useCart.getState().items[0].quantity).toBe(1)
  })
})

describe('DemoDataBanner', () => {
  it('is announced as a status message', async () => {
    const { DemoDataBanner } = await import('@/components/ui/DemoDataBanner')
    renderWithProviders(<DemoDataBanner />)
    expect(screen.getByTestId('demo-data-banner')).toHaveAttribute('role', 'status')
  })
})

describe('BuyerReturnsPage', () => {
  it('is honest that returns are not available yet and points to the policy', async () => {
    const { BuyerReturnsPage } = await import('@/pages/buyer/ReturnsPage')
    renderWithProviders(<BuyerReturnsPage />)
    expect(screen.getByText(/from your account is not available yet/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /returns policy/i })).toHaveAttribute('href', '/legal/returns')
  })
})
