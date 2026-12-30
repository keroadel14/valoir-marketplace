import { describe, it, expect, afterEach, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { Route, Routes } from 'react-router-dom'
import { AxiosError, AxiosHeaders } from 'axios'
import { renderWithProviders, signIn, signOut } from './utils'
import { DashboardLayout } from '@/layouts/DashboardLayout'
import { getErrorMessage } from '@/api/client'
import { isDemoReadOnly, demoReadOnlyMessage } from '@/utils/demo'

vi.mock('@/api/notifications', () => ({
  buyerExtraApi: {
    notifications: vi.fn().mockResolvedValue({ items: [], unreadCount: 0, page: 1, pageSize: 1, totalCount: 0 }),
    markRead: vi.fn(),
    markAllRead: vi.fn(),
  },
}))

const links = [{ to: '/admin', label: 'Overview' }]

function renderAdmin() {
  return renderWithProviders(
    <Routes><Route element={<DashboardLayout title="Admin" links={links} />}><Route path="/admin" element={<p>admin home</p>} /></Route></Routes>,
    { route: '/admin' },
  )
}

function apiError(status: number, data: unknown) {
  const headers = new AxiosHeaders()
  return new AxiosError('Request failed', 'ERR_BAD_REQUEST', { headers }, undefined, {
    status, statusText: '', headers: {}, config: { headers }, data,
  })
}

afterEach(() => {
  signOut()
  document.documentElement.lang = 'en'
})

describe('view-only demo admin', () => {
  it('recognises the demo admin email regardless of case', () => {
    expect(isDemoReadOnly('admin@demo.valoir')).toBe(true)
    expect(isDemoReadOnly(' Admin@Demo.VALOIR ')).toBe(true)
    expect(isDemoReadOnly('seller1@demo.valoir')).toBe(false)
    expect(isDemoReadOnly(undefined)).toBe(false)
  })

  it('shows the view-only notice to the demo admin', () => {
    signIn({ email: 'admin@demo.valoir', roles: ['Admin'], boutiqueId: null, boutiqueStatus: null })
    renderAdmin()
    expect(screen.getByTestId('demo-read-only')).toHaveTextContent(/view-only demo/i)
    expect(screen.getByText('admin home')).toBeInTheDocument()
  })

  it('does not show the notice to a real admin', () => {
    signIn({ email: 'owner@valoir.app', roles: ['Admin'], boutiqueId: null, boutiqueStatus: null })
    renderAdmin()
    expect(screen.queryByTestId('demo-read-only')).not.toBeInTheDocument()
  })

  it('turns the server refusal into a plain sentence, in the page language', () => {
    const err = apiError(403, { status: 403, title: 'View-only demo account', detail: 'server text', code: 'demo_read_only' })
    expect(getErrorMessage(err)).toBe(demoReadOnlyMessage('en'))
    document.documentElement.lang = 'ar'
    expect(getErrorMessage(err)).toBe(demoReadOnlyMessage('ar'))
  })

  it('leaves other 403 errors as the server wrote them', () => {
    const err = apiError(403, { status: 403, title: 'Forbidden', detail: 'You do not own this order.' })
    expect(getErrorMessage(err)).toBe('You do not own this order.')
  })
})