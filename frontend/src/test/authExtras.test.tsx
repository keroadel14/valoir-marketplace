import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { renderWithProviders, signIn, signOut } from './utils'

vi.mock('@/api/auth', async () => {
  const actual = await vi.importActual<typeof import('@/api/auth')>('@/api/auth')
  return { ...actual, authApi: { ...actual.authApi, forgotPassword: vi.fn(), resetPassword: vi.fn(), providers: vi.fn(), externalLogin: vi.fn(), login: vi.fn() } }
})
vi.mock('@/api/follows', () => ({ followsApi: { list: vi.fn(), follow: vi.fn(), unfollow: vi.fn() } }))
vi.mock('@/api/buyer', () => ({
  buyerApi: { loyalty: vi.fn(), listOrders: vi.fn(), listAddresses: vi.fn() },
}))
vi.mock('@/api/catalog', async () => {
  const actual = await vi.importActual<typeof import('@/api/catalog')>('@/api/catalog')
  return { ...actual, catalogApi: { ...actual.catalogApi, boutique: vi.fn(), list: vi.fn() } }
})

import { authApi } from '@/api/auth'
import { followsApi } from '@/api/follows'
import { buyerApi } from '@/api/buyer'
import { catalogApi } from '@/api/catalog'
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage'
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage'
import { LoginPage } from '@/pages/auth/LoginPage'
import { SocialLogin } from '@/components/auth/SocialLogin'
import { BoutiquePage } from '@/pages/public/SimplePages'
import { AccountOverview } from '@/pages/buyer/AccountPage'
import { ProductImage } from '@/components/product/ProductImage'
import { getProductDisplay, loadPhotoManifest } from '@/utils/productImages'

const auth = vi.mocked(authApi)
const follows = vi.mocked(followsApi)
const buyer = vi.mocked(buyerApi)
const catalog = vi.mocked(catalogApi)

beforeEach(() => { vi.clearAllMocks(); localStorage.clear() })
afterEach(() => signOut())

describe('forgot password', () => {
  it('sends the address and shows a neutral confirmation (it never says whether the account exists)', async () => {
    auth.forgotPassword.mockResolvedValue({ devResetLink: null })
    renderWithProviders(<ForgotPasswordPage />)
    await userEvent.type(screen.getByLabelText(/e-?mail/i), '  me@example.test ')
    await userEvent.click(screen.getByRole('button', { name: /send reset link/i }))
    await waitFor(() => expect(auth.forgotPassword).toHaveBeenCalledWith('me@example.test'))
    expect(await screen.findByText(/if this address belongs to an account/i)).toBeInTheDocument()
    expect(screen.queryByText(/development mode/i)).not.toBeInTheDocument()
  })

  it('shows the development link when the server returns one', async () => {
    auth.forgotPassword.mockResolvedValue({ devResetLink: 'http://localhost:5173/reset-password?email=a&token=b' })
    renderWithProviders(<ForgotPasswordPage />)
    await userEvent.type(screen.getByLabelText(/e-?mail/i), 'a@b.co')
    await userEvent.click(screen.getByRole('button', { name: /send reset link/i }))
    expect(await screen.findByRole('link', { name: /reset-password\?email=a/ })).toBeInTheDocument()
  })

  it('shows the server error', async () => {
    auth.forgotPassword.mockRejectedValue(new Error('Too many requests'))
    renderWithProviders(<ForgotPasswordPage />)
    await userEvent.type(screen.getByLabelText(/e-?mail/i), 'a@b.co')
    await userEvent.click(screen.getByRole('button', { name: /send reset link/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Too many requests')
  })
})

describe('reset password', () => {
  const renderReset = (qs: string) =>
    renderWithProviders(<Routes><Route path="/reset-password" element={<ResetPasswordPage />} /><Route path="/login" element={<div>login page</div>} /></Routes>, { route: `/reset-password${qs}` })

  it('rejects a link without email/token', () => {
    renderReset('')
    expect(screen.getByRole('alert')).toHaveTextContent(/not valid/i)
    expect(screen.getByRole('link', { name: /request a new link/i })).toHaveAttribute('href', '/forgot-password')
  })

  it('blocks mismatching passwords, then submits email, token and the new password', async () => {
    auth.resetPassword.mockResolvedValue({} as never)
    renderReset('?email=me%40example.test&token=TOKEN123')
    const [pw, confirm] = [screen.getByLabelText(/^new password/i), screen.getByLabelText(/confirm password/i)]
    await userEvent.type(pw, 'An0ther!LongPass')
    await userEvent.type(confirm, 'different')
    expect(screen.getByText(/do not match/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /change password/i })).toBeDisabled()

    await userEvent.clear(confirm)
    await userEvent.type(confirm, 'An0ther!LongPass')
    await userEvent.click(screen.getByRole('button', { name: /change password/i }))
    await waitFor(() => expect(auth.resetPassword).toHaveBeenCalledWith({ email: 'me@example.test', token: 'TOKEN123', newPassword: 'An0ther!LongPass' }))
    expect(await screen.findByText(/password changed/i)).toBeInTheDocument()
  })

  it('shows the API error for an expired link', async () => {
    auth.resetPassword.mockRejectedValue(new Error('This password reset link is invalid or has expired.'))
    renderReset('?email=a%40b.co&token=OLD')
    await userEvent.type(screen.getByLabelText(/^new password/i), 'An0ther!LongPass')
    await userEvent.type(screen.getByLabelText(/confirm password/i), 'An0ther!LongPass')
    await userEvent.click(screen.getByRole('button', { name: /change password/i }))
    expect(await screen.findByText(/invalid or has expired/i)).toBeInTheDocument()
  })
})

describe('social sign-in buttons', () => {
  it('renders nothing when no provider is configured', async () => {
    auth.providers.mockResolvedValue({ googleClientId: null, facebookAppId: null })
    const { container } = renderWithProviders(<SocialLogin onError={() => {}} />)
    await waitFor(() => expect(auth.providers).toHaveBeenCalled())
    expect(container).toBeEmptyDOMElement()
  })

  it('shows only the providers the server reports', async () => {
    auth.providers.mockResolvedValue({ googleClientId: 'gid', facebookAppId: null })
    renderWithProviders(<SocialLogin onError={() => {}} />)
    expect(await screen.findByTestId('google-button')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /facebook/i })).not.toBeInTheDocument()
  })

  it('offers Facebook when it is configured', async () => {
    auth.providers.mockResolvedValue({ googleClientId: null, facebookAppId: 'fb' })
    renderWithProviders(<SocialLogin onError={() => {}} />)
    expect(await screen.findByRole('button', { name: /continue with facebook/i })).toBeInTheDocument()
    expect(screen.queryByTestId('google-button')).not.toBeInTheDocument()
  })
})

describe('login page extras', () => {
  it('links to forgot-password and offers one-click demo accounts', async () => {
    auth.providers.mockResolvedValue({ googleClientId: null, facebookAppId: null })
    renderWithProviders(<LoginPage />)
    expect(screen.getByRole('link', { name: /forgot password/i })).toHaveAttribute('href', '/forgot-password')
    await userEvent.click(within(screen.getByTestId('demo-accounts')).getByRole('button', { name: /seller/i }))
    expect(screen.getByLabelText(/^e-?mail/i)).toHaveValue('seller1@demo.valoir')
    expect((screen.getByLabelText(/^password/i) as HTMLInputElement).value).toBeTruthy()
  })
})

describe('follow button on a boutique page', () => {
  const boutique = { id: 'b-1', storeName: 'Atelier Noor', slug: 'atelier-noor', approvedAt: '2025-01-01', productCount: 2 }
  const renderPage = () => renderWithProviders(<Routes><Route path="/sellers/:slug" element={<BoutiquePage />} /></Routes>, { route: '/sellers/atelier-noor' })
  beforeEach(() => {
    catalog.boutique.mockResolvedValue(boutique)
    catalog.list.mockResolvedValue({ items: [], page: 1, pageSize: 12, totalCount: 0, totalPages: 1, source: 'api' })
  })

  it('sends signed-out visitors to sign in', async () => {
    renderPage()
    expect(await screen.findByRole('link', { name: /follow/i })).toHaveAttribute('href', '/login')
  })

  it('follows, and shows the state the API reports', async () => {
    signIn({ roles: ['Buyer'] })
    follows.list.mockResolvedValueOnce([]).mockResolvedValue([{ boutiqueId: 'b-1', storeName: 'Atelier Noor', slug: 'atelier-noor' }])
    follows.follow.mockResolvedValue({} as never)
    renderPage()
    const btn = await screen.findByRole('button', { name: /^follow$/i })
    expect(btn).toHaveAttribute('aria-pressed', 'false')
    await userEvent.click(btn)
    await waitFor(() => expect(follows.follow).toHaveBeenCalledWith('b-1'))
    expect(await screen.findByRole('button', { name: /following/i })).toHaveAttribute('aria-pressed', 'true')
  })

  it('unfollows when already following', async () => {
    signIn({ roles: ['Buyer'] })
    follows.list.mockResolvedValue([{ boutiqueId: 'b-1', storeName: 'Atelier Noor', slug: 'atelier-noor' }])
    follows.unfollow.mockResolvedValue({} as never)
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: /following/i }))
    await waitFor(() => expect(follows.unfollow).toHaveBeenCalledWith('b-1'))
  })

  it('is not offered to sellers or on demo data', async () => {
    signIn({ roles: ['Vendor'] })
    follows.list.mockResolvedValue([])
    const { unmount } = renderPage()
    await screen.findByRole('heading', { name: 'Atelier Noor' })
    expect(screen.queryByRole('button', { name: /follow/i })).not.toBeInTheDocument()
    unmount()
    signIn({ roles: ['Buyer'] })
    catalog.boutique.mockResolvedValue({ ...boutique, isDemo: true })
    renderPage()
    await screen.findByRole('heading', { name: 'Atelier Noor' })
    expect(screen.queryByRole('button', { name: /follow/i })).not.toBeInTheDocument()
  })
})

describe('loyalty card', () => {
  it('shows points, tier and the distance to the next tier from the API', async () => {
    signIn({ roles: ['Buyer'] })
    buyer.listOrders.mockResolvedValue({ items: [], page: 1, pageSize: 20, totalCount: 0 })
    buyer.listAddresses.mockResolvedValue([])
    buyer.loyalty.mockResolvedValue({ points: 120, tier: 'Silver', totalSpent: 1200, nextTier: 'Gold', nextTierAt: 2000 })
    renderWithProviders(<AccountOverview />)
    const card = await screen.findByTestId('loyalty-card')
    expect(card).toHaveTextContent('120 points')
    expect(card).toHaveTextContent('Silver')
    expect(card).toHaveTextContent(/spend \$800 more to reach Gold/i)
  })

  it('is simply absent when the endpoint is unavailable', async () => {
    signIn({ roles: ['Buyer'] })
    buyer.listOrders.mockResolvedValue({ items: [], page: 1, pageSize: 20, totalCount: 0 })
    buyer.listAddresses.mockResolvedValue([])
    buyer.loyalty.mockRejectedValue(new Error('nope'))
    renderWithProviders(<AccountOverview />)
    await screen.findByText(/welcome back/i)
    expect(screen.queryByTestId('loyalty-card')).not.toBeInTheDocument()
  })
})

describe('product pictures', () => {
  it('falls back from the photo to the illustration, then to a branded placeholder', () => {
    const { container } = renderWithProviders(<ProductImage src="/photo.jpg" fallback="/art.svg" alt="Coat" />)
    const img = () => container.querySelector('img')!
    expect(img().getAttribute('src')).toBe('/photo.jpg')
    fireEvent.error(img())
    expect(img().getAttribute('src')).toBe('/art.svg')
    fireEvent.error(img())
    expect(container.querySelector('img')).toBeNull()
    expect(screen.getByRole('img', { name: 'Coat' })).toBeInTheDocument()
  })

  it('uses a photo only when the manifest lists it', async () => {
    expect(getProductDisplay({ id: '1', slug: 'camel-coat', title: 'Camel Coat' }).photoUrl).toBeUndefined()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ['camel-coat', 'p001'] }))
    await loadPhotoManifest()
    expect(getProductDisplay({ id: '1', slug: 'camel-coat', title: 'Camel Coat' }).photoUrl).toBe('/images/products/camel-coat.jpg')
    expect(getProductDisplay({ slug: 'demo-fashion-001' }).photoUrl).toBe('/images/products/p001.jpg')
    expect(getProductDisplay({ id: '2', slug: 'other', title: 'Other' }).photoUrl).toBeUndefined()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }))
    await loadPhotoManifest() // a missing manifest keeps the previous state; it never throws
    vi.unstubAllGlobals()
  })
})
