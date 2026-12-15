import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes, useLocation } from 'react-router-dom'
import { renderWithProviders, signIn, signOut } from './utils'
import { DataTable, type Column } from '@/components/dashboard/DataTable'
import { ReasonDialog } from '@/components/dashboard/ReasonDialog'
import { DashboardLayout } from '@/layouts/DashboardLayout'
import { smoothPath } from '@/components/charts/useWidth'

vi.mock('@/api/notifications', () => ({
  buyerExtraApi: { notifications: vi.fn(), markRead: vi.fn(), markAllRead: vi.fn() },
}))
vi.mock('@/api/admin', async () => {
  const actual = await vi.importActual<typeof import('@/api/admin')>('@/api/admin')
  return {
    ...actual,
    adminApi: {
      metrics: vi.fn(), boutiques: vi.fn(), approveBoutique: vi.fn(), suspendBoutique: vi.fn(), rejectBoutique: vi.fn(),
      reinstateBoutique: vi.fn(), products: vi.fn(), featureProduct: vi.fn(), unlistProduct: vi.fn(),
      orders: vi.fn(), users: vi.fn(), suspendUser: vi.fn(), reactivateUser: vi.fn(), disputes: vi.fn(), audit: vi.fn(),
    },
  }
})

import { buyerExtraApi } from '@/api/notifications'
import { adminApi } from '@/api/admin'
import { NotificationsPage } from '@/pages/buyer/NotificationsPage'
import { AdminBoutiquesPage, AdminDisputesPage } from '@/pages/admin/AdminDashboard'

const notif = vi.mocked(buyerExtraApi)
const admin = vi.mocked(adminApi)

beforeEach(() => { vi.clearAllMocks(); localStorage.clear() })
afterEach(() => signOut())

interface Row { id: string; name: string; qty: number }
const rows: Row[] = Array.from({ length: 12 }, (_, i) => ({ id: `r${i}`, name: `Item ${String(i).padStart(2, '0')}`, qty: (i * 7) % 12 }))
const cols: Column<Row>[] = [
  { key: 'name', header: 'Name', sortValue: (r) => r.name, render: (r) => r.name },
  { key: 'qty', header: 'Qty', sortValue: (r) => r.qty, render: (r) => String(r.qty) },
]

describe('DataTable', () => {
  const table = (props: Partial<Parameters<typeof DataTable<Row>>[0]> = {}) =>
    renderWithProviders(<DataTable rows={rows} columns={cols} rowKey={(r) => r.id} pageSize={5} searchText={(r) => r.name} emptyTitle="Nothing here" {...props} />)

  it('paginates and shows the range', async () => {
    table()
    expect(screen.getByText('Item 00')).toBeInTheDocument()
    expect(screen.queryByText('Item 05')).not.toBeInTheDocument()
    expect(screen.getByText('1–5 of 12')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /next page/i }))
    expect(screen.getByText('Item 05')).toBeInTheDocument()
    expect(screen.getByText('6–10 of 12')).toBeInTheDocument()
  })

  it('sorts a column ascending then descending', async () => {
    table({ initialSort: { key: 'qty', dir: 'asc' } })
    const first = () => screen.getAllByRole('row')[1]
    const asc = within(first()).getAllByRole('cell')[1].textContent
    await userEvent.click(screen.getByRole('button', { name: /qty/i }))
    const desc = within(first()).getAllByRole('cell')[1].textContent
    expect(Number(asc)).toBe(0)
    expect(Number(desc)).toBeGreaterThan(Number(asc))
  })

  it('filters by the search box and shows a no-results state', async () => {
    table()
    await userEvent.type(screen.getByRole('textbox'), 'Item 11')
    expect(screen.getByText('Item 11')).toBeInTheDocument()
    expect(screen.queryByText('Item 00')).not.toBeInTheDocument()
    await userEvent.clear(screen.getByRole('textbox'))
    await userEvent.type(screen.getByRole('textbox'), 'zzz')
    expect(screen.getByText(/no matching results/i)).toBeInTheDocument()
  })

  it('shows the empty state when there are no rows, and skeleton rows while loading', () => {
    const { unmount } = table({ rows: [] })
    expect(screen.getByText('Nothing here')).toBeInTheDocument()
    unmount()
    const { container } = table({ loading: true })
    expect(container.querySelectorAll('.skeleton').length).toBeGreaterThan(0)
  })
})

describe('ReasonDialog', () => {
  it('cannot be confirmed without a reason, then sends the trimmed reason', async () => {
    const onConfirm = vi.fn()
    renderWithProviders(<ReasonDialog title="Suspend" confirmLabel="Do it" onConfirm={onConfirm} onClose={() => {}} />)
    expect(screen.getByRole('button', { name: 'Do it' })).toBeDisabled()
    await userEvent.type(screen.getByRole('textbox'), '  policy breach ')
    await userEvent.click(screen.getByRole('button', { name: 'Do it' }))
    expect(onConfirm).toHaveBeenCalledWith('policy breach')
  })
  it('closes on Escape', async () => {
    const onClose = vi.fn()
    renderWithProviders(<ReasonDialog title="Suspend" confirmLabel="Go" onConfirm={() => {}} onClose={onClose} />)
    await userEvent.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalled()
  })
})

describe('DashboardLayout', () => {
  const links = [{ to: '/seller', label: 'Overview' }, { to: '/seller/products', label: 'Products' }]
  const Probe = () => { const l = useLocation(); return <div data-testid="where">{l.pathname + l.search}</div> }
  const renderLayout = () => {
    signIn()
    notif.notifications.mockResolvedValue({ items: [], unreadCount: 3, page: 1, pageSize: 1, totalCount: 0 })
    return renderWithProviders(
      <Routes><Route element={<DashboardLayout title="Seller" links={links} />}><Route path="/seller" element={<Probe />} /><Route path="/seller/products" element={<Probe />} /></Route></Routes>,
      { route: '/seller' },
    )
  }

  it('renders role navigation with the active link marked', () => {
    renderLayout()
    const nav = screen.getByRole('navigation')
    expect(within(nav).getByRole('link', { name: 'Overview' })).toHaveClass('is-active')
    expect(within(nav).getByRole('link', { name: 'Products' })).not.toHaveClass('is-active')
  })

  it('collapses the sidebar and remembers it', async () => {
    const { container, unmount } = renderLayout()
    await userEvent.click(screen.getByRole('button', { name: /collapse sidebar/i }))
    expect(container.querySelector('.dash')).toHaveClass('is-collapsed')
    expect(localStorage.getItem('valoir_sidebar_collapsed')).toBe('1')
    unmount()
    const again = renderLayout()
    expect(again.container.querySelector('.dash')).toHaveClass('is-collapsed')
  })

  it('topbar search jumps to the seller product list with ?q=', async () => {
    renderLayout()
    await userEvent.type(screen.getByRole('textbox', { name: /search/i }), 'cape{Enter}')
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/seller/products?q=cape'))
  })

  it('shows the unread-notifications dot and opens the bell popover', async () => {
    const { container } = renderLayout()
    await waitFor(() => expect(container.querySelector('.tb-btn .dot')).toBeInTheDocument())
    await userEvent.click(screen.getByRole('button', { name: /^notifications$/i }))
    expect(screen.getByText(/3 unread notifications/i)).toBeInTheDocument()
  })
})

describe('NotificationsPage', () => {
  const list = {
    items: [
      { id: 'n1', type: 'Order', title: 'Your order shipped', message: 'On the way', linkUrl: '/account/orders', isRead: false, createdAt: new Date().toISOString() },
      { id: 'n2', type: 'Order', title: 'Delivered', message: 'Arrived', linkUrl: null, isRead: true, createdAt: new Date().toISOString() },
    ],
    unreadCount: 1, page: 1, pageSize: 50, totalCount: 2,
  }
  it('lists notifications, filters to unread, and marks all as read', async () => {
    signIn({ roles: ['Buyer'] })
    notif.notifications.mockResolvedValue(list)
    notif.markAllRead.mockResolvedValue({} as never)
    renderWithProviders(<NotificationsPage />)
    expect(await screen.findByText('Your order shipped')).toBeInTheDocument()
    expect(screen.getByText('Delivered')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /^unread \(1\)$/i }))
    expect(screen.queryByText('Delivered')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /mark all as read/i }))
    await waitFor(() => expect(notif.markAllRead).toHaveBeenCalled())
  })
  it('shows an empty state', async () => {
    signIn({ roles: ['Buyer'] })
    notif.notifications.mockResolvedValue({ items: [], unreadCount: 0, page: 1, pageSize: 50, totalCount: 0 })
    renderWithProviders(<NotificationsPage />)
    expect(await screen.findByText(/no notifications yet/i)).toBeInTheDocument()
  })
})

describe('Admin pages', () => {
  const bq = (status: string) => ({ id: 'b1', storeName: 'Elegant Fashion', slug: 'elegant', status, commissionRate: 0.12, payoutHoldEnabled: false, ownerEmail: 'o@x.test', createdAt: new Date().toISOString() })
  it('suspending a boutique asks for a reason and sends it', async () => {
    signIn({ roles: ['Admin'] })
    admin.boutiques.mockResolvedValue({ items: [bq('Approved')], page: 1, pageSize: 100, totalCount: 1, totalPages: 1 } as never)
    admin.suspendBoutique.mockResolvedValue({} as never)
    renderWithProviders(<AdminBoutiquesPage />)
    await userEvent.click(await screen.findByRole('button', { name: 'Suspend' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.type(within(dialog).getByRole('textbox'), 'fraud review')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Suspend' }))
    await waitFor(() => expect(admin.suspendBoutique).toHaveBeenCalledWith('b1', 'fraud review'))
  })
  it('approving a pending boutique calls the API', async () => {
    signIn({ roles: ['Admin'] })
    admin.boutiques.mockResolvedValue({ items: [bq('Pending')], page: 1, pageSize: 100, totalCount: 1, totalPages: 1 } as never)
    admin.approveBoutique.mockResolvedValue({} as never)
    renderWithProviders(<AdminBoutiquesPage />)
    await userEvent.click(await screen.findByRole('button', { name: 'Approve' }))
    await waitFor(() => expect(admin.approveBoutique.mock.calls[0][0]).toBe('b1'))
  })
  it('disputes are read-only and say so', async () => {
    signIn({ roles: ['Admin'] })
    admin.disputes.mockResolvedValue({ items: [], totalCount: 0 } as never)
    renderWithProviders(<AdminDisputesPage />)
    expect(screen.getByTestId('disputes-readonly-note')).toHaveTextContent(/read-only/i)
    expect(await screen.findByText(/no disputes/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^(resolve|approve|reject)$/i })).not.toBeInTheDocument()
  })
})

describe('smoothPath', () => {
  it('passes through every point and never dips below the lowest value', () => {
    const pts = [{ x: 0, y: 100 }, { x: 10, y: 20 }, { x: 20, y: 100 }, { x: 30, y: 60 }]
    const d = smoothPath(pts)
    expect(d.startsWith('M0.0,100.0')).toBe(true)
    expect(d).toContain('30.0,60.0')
    const ys = [...d.matchAll(/[CM]?[\d.]+,([\d.]+)/g)].map((m) => Number(m[1]))
    expect(Math.max(...ys)).toBeLessThanOrEqual(100.0001) // monotone: no overshoot past the data
  })
  it('falls back to straight segments for fewer than 3 points', () => {
    expect(smoothPath([{ x: 0, y: 1 }, { x: 5, y: 2 }])).toBe('M0.0,1.0 L5.0,2.0')
  })
})
