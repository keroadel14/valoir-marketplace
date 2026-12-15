import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes, useLocation } from 'react-router-dom'
import { renderWithProviders, signIn, signOut } from './utils'
import { useCart } from '@/stores/cart'

vi.mock('@/api/buyer', () => ({
  buyerApi: {
    listAddresses: vi.fn(),
    createAddress: vi.fn(),
    deleteAddress: vi.fn(),
    setDefaultAddress: vi.fn(),
    listOrders: vi.fn(),
    getOrder: vi.fn(),
    createOrder: vi.fn(),
  },
}))

import { buyerApi } from '@/api/buyer'
import { CartPage } from '@/pages/buyer/CartPage'
import { CheckoutPage } from '@/pages/buyer/CheckoutPage'
import { OrdersPage } from '@/pages/buyer/OrdersPage'
import { OrderDetailPage } from '@/pages/buyer/OrderDetailPage'
import { AddressesPage } from '@/pages/buyer/AddressesPage'

const api = vi.mocked(buyerApi)

const address = {
  id: 'a1', label: 'Home', fullName: 'Buyer One', phone: '+20100', line1: '1 Nile St', city: 'Cairo',
  postalCode: '11511', countryCode: 'EG', isDefault: true,
}

const liveItem = { productId: 'p1', variantId: 'v1', title: 'Silk Cape', price: 2400, quantity: 2 }

function LocationProbe() {
  return <div data-testid="loc">{useLocation().pathname}</div>
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  useCart.setState({ items: [] })
  signIn({ roles: ['Buyer'], email: 'buyer@example.test', fullName: 'Buyer One' })
})
afterEach(() => signOut())

describe('Cart', () => {
  it('shows an empty state with a way back to the shop', () => {
    renderWithProviders(<CartPage />)
    expect(screen.getByRole('link')).toHaveAttribute('href', '/shop')
  })

  it('updates the subtotal when quantity changes and removes lines', async () => {
    useCart.setState({ items: [liveItem] })
    renderWithProviders(<CartPage />)
    expect(screen.getAllByText('$4,800').length).toBeGreaterThanOrEqual(2) // line total + subtotal

    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '3' } })
    expect(screen.getAllByText('$7,200').length).toBeGreaterThanOrEqual(2)

    await userEvent.click(screen.getByRole('button', { name: /remove/i }))
    expect(useCart.getState().items).toHaveLength(0)
  })
})

describe('Checkout', () => {
  it('asks guests to sign in', () => {
    signOut()
    renderWithProviders(<CheckoutPage />)
    expect(screen.getByText(/sign in to checkout/i)).toBeInTheDocument()
  })

  it('preselects the default address and sends variant lines to the API, then opens the order', async () => {
    useCart.setState({ items: [liveItem] })
    api.listAddresses.mockResolvedValue([address])
    api.createOrder.mockResolvedValue({ orderId: 'o-9', orderNumber: 'VAL-9', totalAmount: 4800 })

    renderWithProviders(
      <>
        <LocationProbe />
        <Routes>
          <Route path="/" element={<CheckoutPage />} />
          <Route path="/account/orders/:id" element={<div>detail</div>} />
        </Routes>
      </>,
    )

    const submit = screen.getByRole('button', { name: /place order/i })
    await waitFor(() => expect(submit).toBeEnabled())
    await userEvent.click(submit)

    await waitFor(() =>
      expect(api.createOrder).toHaveBeenCalledWith({
        shippingAddressId: 'a1',
        lines: [{ variantId: 'v1', quantity: 2 }],
        shippingAmount: 0,
      }),
    )
    await waitFor(() => expect(screen.getByTestId('loc')).toHaveTextContent('/account/orders/o-9'))
    expect(useCart.getState().items).toHaveLength(0) // cart cleared only after a successful order
  })

  it('blocks placing an order without an address and links to address management', async () => {
    useCart.setState({ items: [liveItem] })
    api.listAddresses.mockResolvedValue([])
    renderWithProviders(<CheckoutPage />)
    expect(screen.getByRole('button', { name: /place order/i })).toBeDisabled()
    expect(await screen.findByRole('link', { name: /manage addresses/i })).toHaveAttribute('href', '/account/addresses')
  })

  it('explains why lines without a variant id cannot be ordered and keeps the cart', async () => {
    useCart.setState({ items: [{ productId: 'd1', title: 'Demo piece', price: 100, quantity: 1 }] })
    api.listAddresses.mockResolvedValue([address])
    renderWithProviders(<CheckoutPage />)
    const submit = screen.getByRole('button', { name: /place order/i })
    await waitFor(() => expect(submit).toBeEnabled())
    await userEvent.click(submit)
    expect(await screen.findByText(/require a product variant id/i)).toBeInTheDocument()
    expect(api.createOrder).not.toHaveBeenCalled()
    expect(useCart.getState().items).toHaveLength(1)
  })

  it('shows the API error (e.g. out of stock) and does not clear the cart', async () => {
    useCart.setState({ items: [liveItem] })
    api.listAddresses.mockResolvedValue([address])
    api.createOrder.mockRejectedValue(new Error('Insufficient stock'))
    renderWithProviders(<CheckoutPage />)
    const submit = screen.getByRole('button', { name: /place order/i })
    await waitFor(() => expect(submit).toBeEnabled())
    await userEvent.click(submit)
    expect(await screen.findByText('Insufficient stock')).toBeInTheDocument()
    expect(useCart.getState().items).toHaveLength(1)
  })
})

describe('Orders', () => {
  it('lists orders with a working details link', async () => {
    api.listOrders.mockResolvedValue({
      items: [{ id: 'o1', orderNumber: 'VAL-1', totalAmount: 1200, status: 'Paid', createdAt: '2026-03-01T10:00:00Z' }],
      page: 1, pageSize: 20, totalCount: 1,
    })
    renderWithProviders(<OrdersPage />)
    expect(await screen.findByText('VAL-1')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Details' })).toHaveAttribute('href', '/account/orders/o1')
  })

  it('shows an empty state and an error state', async () => {
    api.listOrders.mockResolvedValueOnce({ items: [], page: 1, pageSize: 20, totalCount: 0 })
    const { unmount } = renderWithProviders(<OrdersPage />)
    expect(await screen.findByText(/no orders yet/i)).toBeInTheDocument()
    unmount()

    api.listOrders.mockRejectedValueOnce(new Error('Server down'))
    renderWithProviders(<OrdersPage />)
    expect(await screen.findByText('Server down')).toBeInTheDocument()
  })
})

describe('Order detail', () => {
  const detail = {
    id: 'o1', orderNumber: 'VAL-1', totalAmount: 2500, shippingAmount: 100, status: 'PendingPayment',
    createdAt: '2026-03-01T10:00:00Z', expiresAt: '2026-03-01T10:10:00Z',
    vendorOrders: [
      {
        id: 'vo1', boutiqueId: 'b1', subtotal: 2400, status: 'Pending', trackingNumber: 'TRK-7', carrier: 'DHL',
        items: [{ id: 'i1', variantId: 'v1', quantity: 2, unitPrice: 1200, productTitle: 'Silk Cape' }],
      },
    ],
  }

  it('renders items, tracking and totals, and flags a pending payment', async () => {
    api.getOrder.mockResolvedValue(detail)
    renderWithProviders(
      <Routes><Route path="/account/orders/:id" element={<OrderDetailPage />} /></Routes>,
      { route: '/account/orders/o1' },
    )
    expect(await screen.findByText('VAL-1')).toBeInTheDocument()
    expect(screen.getByText(/Silk Cape × 2/)).toBeInTheDocument()
    expect(screen.getByText('DHL: TRK-7')).toBeInTheDocument()
    expect(screen.getByText('Total: $2,500')).toBeInTheDocument()
    expect(screen.getByText(/awaiting payment confirmation/i)).toBeInTheDocument()
    expect(api.getOrder).toHaveBeenCalledWith('o1')
  })

  it('shows the error and a way back when the order is not found', async () => {
    api.getOrder.mockRejectedValue(new Error('Order not found.'))
    renderWithProviders(
      <Routes><Route path="/account/orders/:id" element={<OrderDetailPage />} /></Routes>,
      { route: '/account/orders/zzz' },
    )
    expect(await screen.findByText('Order not found.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /back to orders/i })).toBeInTheDocument()
  })
})

describe('Addresses', () => {
  it('shows an empty state, then creates the first address as default', async () => {
    api.listAddresses.mockResolvedValue([])
    api.createAddress.mockResolvedValue({ id: 'a2' })
    renderWithProviders(<AddressesPage />)
    expect(await screen.findByText(/no saved addresses/i)).toBeInTheDocument()

    await userEvent.type(screen.getByPlaceholderText('Full name'), 'Buyer One')
    await userEvent.type(screen.getByPlaceholderText('Phone'), '+20100')
    await userEvent.type(screen.getByPlaceholderText('Address line 1'), '1 Nile St')
    await userEvent.type(screen.getByPlaceholderText('City'), 'Cairo')
    await userEvent.type(screen.getByPlaceholderText('Postal code'), '11511')
    await userEvent.click(screen.getByRole('button', { name: /save address/i }))

    await waitFor(() => expect(api.createAddress).toHaveBeenCalled())
    expect(api.createAddress.mock.calls[0][0]).toMatchObject({
      fullName: 'Buyer One', city: 'Cairo', countryCode: 'EG', isDefault: true,
    })
  })

  it('lists addresses and can delete one', async () => {
    api.listAddresses.mockResolvedValue([address])
    api.deleteAddress.mockResolvedValue({} as never)
    renderWithProviders(<AddressesPage />)
    expect(await screen.findByText(/1 Nile St/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(api.deleteAddress.mock.calls[0][0]).toBe('a1'))
  })
})
