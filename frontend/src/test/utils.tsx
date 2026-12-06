import type { ReactElement } from 'react'
import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { I18nProvider } from '@/i18n'
import { useAuth } from '@/stores/auth'
import type { AuthResponse } from '@/types'

export function makeUser(overrides: Partial<AuthResponse> = {}): AuthResponse {
  return {
    accessToken: 'test-access',
    refreshToken: 'test-refresh',
    accessTokenExpiresAt: new Date(Date.now() + 3600_000).toISOString(),
    refreshTokenExpiresAt: new Date(Date.now() + 86_400_000).toISOString(),
    userId: 'u-1',
    email: 'seller@example.test',
    fullName: 'Test Seller',
    roles: ['Vendor'],
    boutiqueId: 'b-1',
    boutiqueStatus: 'Approved',
    ...overrides,
  }
}

export function signIn(overrides: Partial<AuthResponse> = {}) {
  useAuth.getState().setAuth(makeUser(overrides))
}

export function signOut() {
  useAuth.getState().logout()
}

/** Render with router + react-query (no retries) + i18n, like the real app shell. */
export function renderWithProviders(ui: ReactElement, { route = '/' }: { route?: string } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return {
    client,
    ...render(
      <QueryClientProvider client={client}>
        <I18nProvider>
          <MemoryRouter initialEntries={[route]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>{ui}</MemoryRouter>
        </I18nProvider>
      </QueryClientProvider>,
    ),
  }
}
