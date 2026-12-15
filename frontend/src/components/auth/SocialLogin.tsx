import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { authApi } from '@/api/auth'
import { getErrorMessage } from '@/api/client'
import { useAuth } from '@/stores/auth'
import { useI18n } from '@/i18n'
import type { AuthResponse } from '@/types'

interface GoogleId {
  initialize: (cfg: { client_id: string; callback: (r: { credential: string }) => void }) => void
  renderButton: (el: HTMLElement, opts: Record<string, unknown>) => void
}
interface FacebookSdk {
  init: (cfg: Record<string, unknown>) => void
  login: (cb: (r: { authResponse?: { accessToken: string } }) => void, opts: Record<string, unknown>) => void
}
declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } }
    FB?: FacebookSdk
    fbAsyncInit?: () => void
  }
}

function loadScript(src: string, id: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (document.getElementById(id)) return resolve()
    const s = document.createElement('script')
    s.id = id; s.src = src; s.async = true
    s.onload = () => resolve(); s.onerror = () => reject(new Error(`Could not load ${src}`))
    document.head.appendChild(s)
  })
}

export const homeFor = (res: AuthResponse) =>
  res.roles.includes('Admin') || res.roles.includes('SuperAdmin') ? '/admin' : res.roles.includes('Vendor') ? '/seller' : '/account'

/**
 * "Continue with Google / Facebook". Rendered only for providers the server reports as configured
 * (GET /auth/providers), so with no keys set up nothing appears.
 */
export function SocialLogin({ onError }: { onError: (message: string) => void }) {
  const { lang } = useI18n()
  const ar = lang === 'ar'
  const setAuth = useAuth((s) => s.setAuth)
  const nav = useNavigate()
  const googleRef = useRef<HTMLDivElement>(null)
  const [busy, setBusy] = useState(false)
  const providers = useQuery({ queryKey: ['auth-providers'], queryFn: authApi.providers, retry: false, staleTime: 5 * 60_000 })
  const googleId = providers.data?.googleClientId
  const facebookId = providers.data?.facebookAppId

  const finish = async (provider: 'google' | 'facebook', token: string) => {
    setBusy(true)
    try {
      const res = await authApi.externalLogin(provider, token)
      setAuth(res)
      nav(homeFor(res))
    } catch (err) {
      onError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    if (!googleId || !googleRef.current) return
    let cancelled = false
    loadScript('https://accounts.google.com/gsi/client', 'gsi-client')
      .then(() => {
        if (cancelled || !googleRef.current || !window.google) return
        window.google.accounts.id.initialize({ client_id: googleId, callback: (r) => void finish('google', r.credential) })
        window.google.accounts.id.renderButton(googleRef.current, { theme: 'outline', size: 'large', shape: 'pill', width: 320, text: 'continue_with' })
      })
      .catch(() => onError(ar ? 'تعذّر تحميل تسجيل الدخول عبر Google.' : 'Could not load Google sign-in.'))
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [googleId])

  const facebookLogin = async () => {
    if (!facebookId) return
    try {
      await loadScript('https://connect.facebook.net/en_US/sdk.js', 'facebook-sdk')
      window.FB?.init({ appId: facebookId, version: 'v19.0', cookie: false, xfbml: false })
      window.FB?.login((r) => {
        if (r.authResponse?.accessToken) void finish('facebook', r.authResponse.accessToken)
      }, { scope: 'public_profile,email' })
    } catch {
      onError(ar ? 'تعذّر تحميل تسجيل الدخول عبر Facebook.' : 'Could not load Facebook sign-in.')
    }
  }

  if (!googleId && !facebookId) return null
  return (
    <div className="space-y-3" aria-busy={busy}>
      <div className="flex items-center gap-3 text-xs" style={{ color: 'var(--muted)' }}>
        <span className="h-px flex-1" style={{ background: 'var(--border)' }} />{ar ? 'أو تابع باستخدام' : 'or continue with'}<span className="h-px flex-1" style={{ background: 'var(--border)' }} />
      </div>
      {googleId && <div ref={googleRef} className="flex justify-center" data-testid="google-button" />}
      {facebookId && (
        <button type="button" className="btn-outline w-full" onClick={() => void facebookLogin()} disabled={busy}>
          {ar ? 'المتابعة عبر Facebook' : 'Continue with Facebook'}
        </button>
      )}
    </div>
  )
}
