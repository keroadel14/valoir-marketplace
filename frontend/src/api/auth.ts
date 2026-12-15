import { api } from './client'
import type { AuthResponse } from '@/types'

export const authApi = {
  registerBuyer: (body: {
    email: string
    password: string
    fullName: string
    acceptTerms: boolean
    acceptPrivacyPolicy: boolean
    preferredLanguage?: string
  }) => api.post<AuthResponse>('/auth/register-buyer', body).then((r) => r.data),

  registerVendor: (body: {
    email: string
    password: string
    fullName: string
    storeName: string
    slug: string
    tradeLicenseOrVatId?: string
    acceptTerms: boolean
    acceptPrivacyPolicy: boolean
    acceptVendorAgreement: boolean
    preferredLanguage?: string
  }) => api.post<AuthResponse>('/auth/register-vendor', body).then((r) => r.data),

  login: (email: string, password: string) =>
    api.post<AuthResponse>('/auth/login', { email, password }).then((r) => r.data),

  logout: (refreshToken: string) => api.post('/auth/logout', { refreshToken }),

  /** Always succeeds for a well-formed address. `devResetLink` is only returned by a Development server. */
  forgotPassword: (email: string) =>
    api.post<{ devResetLink: string | null }>('/auth/forgot-password', { email }).then((r) => r.data),

  resetPassword: (body: { email: string; token: string; newPassword: string }) => api.post('/auth/reset-password', body),

  /** Which external sign-in providers the server has configured. */
  providers: () =>
    api.get<{ googleClientId: string | null; facebookAppId: string | null }>('/auth/providers').then((r) => r.data),

  /** Google: the ID token from Google Identity Services. Facebook: the user access token. */
  externalLogin: (provider: 'google' | 'facebook', token: string) =>
    api.post<AuthResponse>(`/auth/external/${provider}`, { token }).then((r) => r.data),
}
