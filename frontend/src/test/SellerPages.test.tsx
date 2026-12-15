import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders, signIn, signOut } from './utils'

vi.mock('@/api/seller', async () => {
  const actual = await vi.importActual<typeof import('@/api/seller')>('@/api/seller')
  return {
    ...actual,
    sellerApi: {
      listProducts: vi.fn(),
      listOrders: vi.fn(),
      createProduct: vi.fn(),
      processOrder: vi.fn(),
      shipOrder: vi.fn(),
      stats: vi.fn(),
    },
  }
})

import { sellerApi } from '@/api/seller'
import { SellerOverview, SellerProducts, SellerOrders, SellerStore } from '@/pages/seller/SellerPages'

const api = vi.mocked(sellerApi)

const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString()

const page = <T,>(items: T[]) => ({ items, totalCount: items.length, truncated: false })

const products = [
  { id: 'p1', title: 'Silk Cape', slug: 'silk-cape', basePrice: 2400, status: 'Published', isFeatured: false, createdAt: '2026-03-01T00:00:00Z' },
  { id: 'p2', title: 'Draft Ring', slug: 'draft-ring', basePrice: 900, status: 'Draft', isFeatured: false, createdAt: '2026-03-02T00:00:00Z' },
]
const orders = [
  { vendorOrderId: 'vo1', orderId: 'o1', orderNumber: 'VAL-1001', subtotal: 2400, status: 'Paid', createdAt: daysAgo(3), trackingNumber: null },
  { vendorOrderId: 'vo2', orderId: 'o2', orderNumber: 'VAL-1002', subtotal: 600, status: 'Delivered', createdAt: daysAgo(4), trackingNumber: 'TRK-9' },
  { vendorOrderId: 'vo3', orderId: 'o3', orderNumber: 'VAL-1003', subtotal: 5000, status: 'Pending', createdAt: daysAgo(5), trackingNumber: null },
]

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  api.stats.mockResolvedValue({ averageRating: null, reviewCount: 0, topProducts: [] })
  signIn()
})
afterEach(() => signOut())

describe('SellerOverview', () => {
  it('shows KPIs computed from the API, not hardcoded values', async () => {
    api.listProducts.mockResolvedValue(page(products))
    api.listOrders.mockResolvedValue(page(orders))
    renderWithProviders(<SellerOverview />)

    // paid orders only: 2400 (Paid) + 600 (Delivered); the 5000 Pending order is excluded
    await waitFor(() => expect(within(screen.getByTestId('kpi-gross')).getByText('$3,000')).toBeInTheDocument())
    expect(within(screen.getByTestId('kpi-active')).getByText('1')).toBeInTheDocument() // 1 published
    expect(within(screen.getByTestId('kpi-tofulfill')).getByText('1')).toBeInTheDocument() // 1 Paid
    expect(within(screen.getByTestId('kpi-rate')).getByText('50%')).toBeInTheDocument() // 1 delivered / 2 paid

    // none of the old fake numbers
    expect(screen.queryByText('$48,250')).not.toBeInTheDocument()
    expect(screen.queryByText('99.4%')).not.toBeInTheDocument()
    expect(screen.queryByText('btq_8921a')).not.toBeInTheDocument()
  })

  it('filters by date range: old orders only count under "All time"', async () => {
    api.listProducts.mockResolvedValue(page(products))
    api.listOrders.mockResolvedValue(page([
      ...orders,
      { vendorOrderId: 'vo-old', orderId: 'o9', orderNumber: 'VAL-0001', subtotal: 1000, status: 'Delivered', createdAt: daysAgo(200), trackingNumber: 'T' },
    ]))
    renderWithProviders(<SellerOverview />)

    await waitFor(() => expect(within(screen.getByTestId('kpi-gross')).getByText('$3,000')).toBeInTheDocument()) // default: last 30 days
    await userEvent.selectOptions(screen.getByRole('combobox', { name: /date range/i }), 'all')
    await waitFor(() => expect(within(screen.getByTestId('kpi-gross')).getByText('$4,000')).toBeInTheDocument())
  })

  it('shows the store rating and best sellers computed by /seller/stats', async () => {
    api.listProducts.mockResolvedValue(page(products))
    api.listOrders.mockResolvedValue(page(orders))
    api.stats.mockResolvedValue({
      averageRating: 4.6, reviewCount: 23,
      topProducts: [{ productId: 'p1', title: 'Silk Cape', slug: 'silk-cape', unitsSold: 7, revenue: 16800 }],
    })
    renderWithProviders(<SellerOverview />)
    expect(await screen.findByTestId('store-rating')).toHaveTextContent('4.6')
    expect(screen.getByTestId('store-rating')).toHaveTextContent('(23)')
    const top = await screen.findByTestId('top-products')
    expect(within(top).getByRole('link', { name: 'Silk Cape' })).toHaveAttribute('href', '/product/silk-cape')
    expect(top).toHaveTextContent('$16,800')
  })

  it('says so when there are no reviews or sales yet (and a failing stats call never breaks the page)', async () => {
    api.listProducts.mockResolvedValue(page(products))
    api.listOrders.mockResolvedValue(page(orders))
    api.stats.mockRejectedValue(new Error('stats down'))
    renderWithProviders(<SellerOverview />)
    expect(await screen.findByText(/no reviews yet/i)).toBeInTheDocument()
    expect(screen.getByText(/best sellers will appear here/i)).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows zero/empty states for a brand-new seller instead of invented numbers', async () => {
    api.listProducts.mockResolvedValue(page([]))
    api.listOrders.mockResolvedValue(page([]))
    renderWithProviders(<SellerOverview />)

    await waitFor(() => expect(within(screen.getByTestId('kpi-gross')).getByText('$0')).toBeInTheDocument())
    expect(within(screen.getByTestId('kpi-rate')).getByText('—')).toBeInTheDocument()
    expect(screen.getByText(/No paid orders yet/i)).toBeInTheDocument()
  })

  it('shows an error with retry when the API fails (no silent demo data)', async () => {
    api.listProducts.mockRejectedValue(new Error('Boom'))
    api.listOrders.mockResolvedValue(page([]))
    renderWithProviders(<SellerOverview />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Boom')
    expect(screen.queryByText('$48,250')).not.toBeInTheDocument()

    api.listProducts.mockResolvedValue(page(products))
    await userEvent.click(screen.getByRole('button', { name: /retry/i }))
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
  })

  it('warns when the boutique is not approved yet', async () => {
    signIn({ boutiqueStatus: 'Pending' })
    api.listProducts.mockResolvedValue(page([]))
    api.listOrders.mockResolvedValue(page([]))
    renderWithProviders(<SellerOverview />)
    expect(await screen.findByText(/must be approved/i)).toBeInTheDocument()
    await waitFor(() => expect(within(screen.getByTestId('kpi-gross')).getByText('$0')).toBeInTheDocument())
  })
})

describe('SellerProducts', () => {
  it('lists real products and the "published" filter matches the backend status', async () => {
    api.listProducts.mockResolvedValue(page(products))
    renderWithProviders(<SellerProducts />)

    expect(await screen.findByText('Silk Cape')).toBeInTheDocument()
    expect(screen.getByText('Draft Ring')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'published' }))
    expect(screen.getByText('Silk Cape')).toBeInTheDocument()
    expect(screen.queryByText('Draft Ring')).not.toBeInTheDocument()
  })

  it('shows an empty state and no fabricated products when the seller has none', async () => {
    api.listProducts.mockResolvedValue(page([]))
    renderWithProviders(<SellerProducts />)
    expect(await screen.findByText(/No creations yet/i)).toBeInTheDocument()
    expect(screen.queryByText(/Royal Chronograph/i)).not.toBeInTheDocument()
  })

  it('surfaces the server error when creating a product fails (no fake success)', async () => {
    api.listProducts.mockResolvedValue(page([]))
    api.createProduct.mockRejectedValue(new Error('Boutique must be Approved before publishing products.'))
    renderWithProviders(<SellerProducts />)

    await screen.findByText(/No creations yet/i)
    await userEvent.click(screen.getByRole('button', { name: /new creation/i }))
    await userEvent.type(screen.getByPlaceholderText('e.g. Royal Chronograph 41mm'), 'Test Piece')
    await userEvent.type(screen.getByPlaceholderText('18500'), '100')
    await userEvent.type(screen.getByPlaceholderText('RO-CHR-41'), 'tp-1')
    await userEvent.click(screen.getByRole('button', { name: /save & publish/i }))

    expect(await screen.findByText(/must be Approved/i)).toBeInTheDocument()
    expect(screen.queryByText(/successfully added/i)).not.toBeInTheDocument()
    expect(api.createProduct.mock.calls[0][0]).toMatchObject({
      title: 'Test Piece',
      slug: 'test-piece',
      basePrice: 100,
      sku: 'TP-1',
      publish: true,
    })
  })
})

describe('SellerOrders', () => {
  it('renders backend order rows and only offers actions the domain allows', async () => {
    api.listOrders.mockResolvedValue(page(orders))
    renderWithProviders(<SellerOrders />)

    expect(await screen.findByText('VAL-1001')).toBeInTheDocument()
    const paidRow = screen.getByText('VAL-1001').closest('tr')!
    expect(within(paidRow).getByRole('button', { name: /process/i })).toBeInTheDocument()
    expect(within(paidRow).getByRole('button', { name: /ship/i })).toBeInTheDocument()

    const pendingRow = screen.getByText('VAL-1003').closest('tr')!
    expect(within(pendingRow).queryByRole('button')).not.toBeInTheDocument()
    expect(within(pendingRow).getByText(/awaiting payment/i)).toBeInTheDocument()

    const deliveredRow = screen.getByText('VAL-1002').closest('tr')!
    expect(within(deliveredRow).getByText('TRK-9')).toBeInTheDocument()
    expect(within(deliveredRow).queryByRole('button')).not.toBeInTheDocument()
  })

  it('ships using the vendorOrderId (not the order id) and refreshes the list', async () => {
    api.listOrders.mockResolvedValue(page(orders))
    api.shipOrder.mockResolvedValue({} as never)
    renderWithProviders(<SellerOrders />)

    const row = (await screen.findByText('VAL-1001')).closest('tr')!
    await userEvent.click(within(row).getByRole('button', { name: /ship/i }))
    await userEvent.type(screen.getByPlaceholderText('e.g. LUX-892193-AE'), ' TRK-123 ')
    await userEvent.click(screen.getByRole('button', { name: /confirm dispatch/i }))

    await waitFor(() => expect(api.shipOrder).toHaveBeenCalledWith('vo1', 'TRK-123', 'DHL Express Luxury'))
    await waitFor(() => expect(api.listOrders).toHaveBeenCalledTimes(2))
  })

  it('keeps the dialog open and shows the server error when shipping fails', async () => {
    api.listOrders.mockResolvedValue(page(orders))
    api.shipOrder.mockRejectedValue(new Error('Cannot ship from status Pending.'))
    renderWithProviders(<SellerOrders />)

    const row = (await screen.findByText('VAL-1001')).closest('tr')!
    await userEvent.click(within(row).getByRole('button', { name: /ship/i }))
    await userEvent.type(screen.getByPlaceholderText('e.g. LUX-892193-AE'), 'X1')
    await userEvent.click(screen.getByRole('button', { name: /confirm dispatch/i }))

    expect(await screen.findByText(/Cannot ship from status/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /confirm dispatch/i })).toBeInTheDocument()
  })

  it('shows an empty state when there are no orders', async () => {
    api.listOrders.mockResolvedValue(page([]))
    renderWithProviders(<SellerOrders />)
    expect(await screen.findByText(/No orders yet/i)).toBeInTheDocument()
  })
})

describe('SellerStore', () => {
  it('shows the signed-in account data, not a hardcoded boutique', () => {
    renderWithProviders(<SellerStore />)
    expect(screen.getByText('seller@example.test')).toBeInTheDocument()
    expect(screen.getByText('b-1')).toBeInTheDocument()
    expect(screen.queryByText(/Maison de Genève/i)).not.toBeInTheDocument()
  })
})
