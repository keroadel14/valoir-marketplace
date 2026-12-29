import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders, signIn, signOut } from './utils'

vi.mock('@/api/admin', async () => {
  const actual = await vi.importActual<typeof import('@/api/admin')>('@/api/admin')
  return {
    ...actual,
    adminApi: { ...actual.adminApi, orders: vi.fn(), disputes: vi.fn() },
  }
})

import { adminApi } from '@/api/admin'
import { AdminOrdersPage, AdminDisputesPage } from '@/pages/admin/AdminDashboard'
import { StatusBadge } from '@/components/dashboard/ui'
import { ErrorBoundary } from '@/components/common/ErrorBoundary'
import { localizeStatus } from '@/utils/status'

const api = vi.mocked(adminApi)
const order = (status: unknown) => ({
  id: 'o1', orderNumber: 'VL-20261215-483B2B84', buyerId: 'b1', totalAmount: 2803.25,
  status, createdAt: '2026-12-15T14:52:28Z', paidAt: null, vendorOrderCount: 2,
})

beforeEach(() => {
  signIn({ roles: ['Admin'], boutiqueId: null, boutiqueStatus: null })
  api.orders.mockResolvedValue({ items: [order('Cancelled')], totalCount: 1 })
  api.disputes.mockResolvedValue({ items: [], totalCount: 0 })
})
afterEach(() => { signOut(); vi.clearAllMocks() })

describe('status helpers', () => {
  it('labels every order status the API can send', () => {
    for (const [value, label] of [
      ['PendingPayment', 'Pending payment'], ['Dispatched', 'Dispatched'], ['InTransit', 'In transit'],
      ['PartiallyRefunded', 'Partially refunded'], ['EscalatedToAdmin', 'Escalated'],
    ]) expect(localizeStatus(value, 'en')).toBe(label)
  })

  it('does not crash on a numeric status', () => {
    expect(localizeStatus(6, 'en')).toBe('6')
    renderWithProviders(<StatusBadge status={6} />)
    expect(screen.getByText('6')).toBeInTheDocument()
  })
})

describe('AdminOrdersPage', () => {
  it('renders the order list with its status', async () => {
    renderWithProviders(<AdminOrdersPage />, { route: '/admin/orders' })
    expect(await screen.findByText('VL-20261215-483B2B84')).toBeInTheDocument()
    expect(screen.getAllByText('Cancelled').length).toBeGreaterThan(0)
  })

  it('still renders if the API ever sends a number', async () => {
    api.orders.mockResolvedValue({ items: [order(6)], totalCount: 1 })
    renderWithProviders(<AdminOrdersPage />, { route: '/admin/orders' })
    expect(await screen.findByText('VL-20261215-483B2B84')).toBeInTheDocument()
  })

  it('filters with status names the API accepts', async () => {
    renderWithProviders(<AdminOrdersPage />, { route: '/admin/orders' })
    await screen.findByText('VL-20261215-483B2B84')
    await userEvent.click(screen.getByRole('button', { name: 'Pending payment' }))
    expect(api.orders).toHaveBeenLastCalledWith({ status: 'PendingPayment' })
    await userEvent.click(screen.getByRole('button', { name: 'Dispatched' }))
    expect(api.orders).toHaveBeenLastCalledWith({ status: 'Dispatched' })
  })
})

describe('AdminDisputesPage', () => {
  it('filters with status names the API accepts', async () => {
    renderWithProviders(<AdminDisputesPage />, { route: '/admin/disputes' })
    await userEvent.click(await screen.findByRole('button', { name: 'Escalated' }))
    expect(api.disputes).toHaveBeenLastCalledWith({ status: 'EscalatedToAdmin' })
  })
})

describe('ErrorBoundary', () => {
  it('shows a plain message and recovery buttons', () => {
    const Boom = () => { throw new Error('kaboom') }
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    render(<ErrorBoundary><Boom /></ErrorBoundary>)
    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong on this page')
    expect(screen.getByRole('button', { name: /reload page/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /go home/i })).toBeInTheDocument()
    spy.mockRestore()
  })
})