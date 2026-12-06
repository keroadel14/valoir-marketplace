import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { renderWithProviders } from './utils'
import { useCart } from '@/stores/cart'
import { colorsOf, sizesOf, findVariant, defaultVariant } from '@/utils/variants'

vi.mock('@/api/catalog', async () => {
  const actual = await vi.importActual<typeof import('@/api/catalog')>('@/api/catalog')
  return { ...actual, catalogApi: { ...actual.catalogApi, getBySlug: vi.fn() } }
})
import { catalogApi } from '@/api/catalog'
import { ProductPage } from '@/pages/public/ProductPage'

const variants = [
  { id: 'v-black-s', sku: 'A-BLK-S', colorName: 'Black', size: 'S', availableQuantity: 5, priceOverride: null },
  { id: 'v-black-m', sku: 'A-BLK-M', colorName: 'Black', size: 'M', availableQuantity: 0, priceOverride: null },
  { id: 'v-ivory-m', sku: 'A-IVY-M', colorName: 'Ivory', size: 'M', availableQuantity: 2, priceOverride: 3000 },
]

const product = {
  id: 'p1', boutiqueId: 'b1', title: 'Silk Cape', slug: 'silk-cape', basePrice: 2400, status: 'Published',
  isFeatured: false, createdAt: '2026-01-01T00:00:00Z', brand: 'Maison', variantId: 'v-black-s', variants,
}

beforeEach(() => {
  localStorage.clear()
  useCart.setState({ items: [] })
  vi.mocked(catalogApi.getBySlug).mockResolvedValue(product as never)
})

const renderPdp = () =>
  renderWithProviders(
    <Routes><Route path="/product/:slug" element={<ProductPage />} /></Routes>,
    { route: '/product/silk-cape' },
  )

describe('variant helpers', () => {
  it('derives options from the real variants', () => {
    expect(colorsOf(variants)).toEqual(['Black', 'Ivory'])
    expect(sizesOf(variants)).toEqual(['S', 'M'])
    expect(findVariant(variants, 'Ivory', 'M')?.id).toBe('v-ivory-m')
    expect(findVariant(variants, 'Ivory', 'S')).toBeUndefined()
    expect(defaultVariant(variants)?.id).toBe('v-black-s')
  })
})

describe('ProductPage variant selection', () => {
  it('shows only the product\'s real colours and sizes (no hardcoded XS/XL)', async () => {
    renderPdp()
    expect(await screen.findByRole('button', { name: 'Ivory' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'XL' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Anthracite' })).not.toBeInTheDocument()
  })

  it('disables sold-out options', async () => {
    renderPdp()
    // Black is preselected; Black/M has no stock
    expect(await screen.findByRole('button', { name: 'M' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'S' })).toBeEnabled()
  })

  it('adds the variant matching the chosen colour and size, at its own price', async () => {
    renderPdp()
    await userEvent.click(await screen.findByRole('button', { name: 'Ivory' }))
    // Ivory only exists in M, so M is selected by default and priced with the override
    expect(screen.getByText(/3,000/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /add to (cart|bag)/i }))

    const [line] = useCart.getState().items
    expect(line.variantId).toBe('v-ivory-m') // not the first variant
    expect(line.price).toBe(3000)
    expect(line.quantity).toBe(1)
  })

  it('caps quantity at the variant\'s available stock', async () => {
    renderPdp()
    await userEvent.click(await screen.findByRole('button', { name: 'Ivory' })) // stock = 2
    const plus = screen.getByRole('button', { name: /increase quantity/i })
    await userEvent.click(plus)
    await userEvent.click(plus)
    await userEvent.click(plus)
    await userEvent.click(screen.getByRole('button', { name: /add to (cart|bag)/i }))
    expect(useCart.getState().items[0].quantity).toBe(2)
  })

  it('blocks add-to-cart when every variant is sold out', async () => {
    vi.mocked(catalogApi.getBySlug).mockResolvedValue({
      ...product,
      variants: variants.map((v) => ({ ...v, availableQuantity: 0 })),
    } as never)
    renderPdp()
    expect(await screen.findByRole('button', { name: /unavailable/i })).toBeDisabled()
  })
})
