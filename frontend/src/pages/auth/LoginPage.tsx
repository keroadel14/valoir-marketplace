import { FormEvent, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertCircle, Eye, EyeOff } from 'lucide-react'
import { useI18n } from '@/i18n'
import { authApi } from '@/api/auth'
import { getErrorMessage } from '@/api/client'
import { useAuth } from '@/stores/auth'
import { Button } from '@/components/ui/Button'
import { AuthShell } from './AuthShell'
import { SocialLogin } from '@/components/auth/SocialLogin'
import { DemoAccounts } from '@/components/auth/DemoAccounts'

export function LoginPage() {
  const { t, lang } = useI18n()
  const ar = lang === 'ar'
  const setAuth = useAuth((s) => s.setAuth)
  const nav = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res = await authApi.login(email, password)
      setAuth(res)
      if (res.roles.includes('Admin') || res.roles.includes('SuperAdmin')) nav('/admin')
      else if (res.roles.includes('Vendor')) nav('/seller')
      else nav('/account')
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell
      title={ar ? 'مرحباً بعودتك' : 'Welcome back'}
      subtitle={ar ? 'سجّل الدخول لمتابعة رحلتك.' : 'Sign in to continue your journey.'}
      panelTitle={ar ? 'أهلاً بك في فالوار' : 'Welcome back to VALOIR'}
      panelText={ar ? 'تابع طلباتك، وأدر متجرك، واكتشف أحدث القطع من البوتيكات المستقلة.' : 'Track your orders, manage your store and discover new pieces from independent boutiques.'}
    >
      <form onSubmit={onSubmit} className="space-y-5" noValidate={false}>
        {error && (
          <div role="alert" className="flex items-start gap-2 rounded-xl border p-3 text-sm" style={{ borderColor: 'color-mix(in srgb, var(--danger) 40%, transparent)', background: 'color-mix(in srgb, var(--danger) 10%, transparent)', color: 'var(--danger)' }}>
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /><span>{error}</span>
          </div>
        )}
        <div>
          <label htmlFor="login-email" className="mb-1.5 block text-xs font-bold uppercase tracking-wider">{t.auth.email}</label>
          <input id="login-email" className="input" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="login-password" className="block text-xs font-bold uppercase tracking-wider">{t.auth.password}</label>
            <Link to="/forgot-password" className="text-xs font-semibold" style={{ color: 'var(--accent-strong)' }}>{ar ? 'نسيت كلمة المرور؟' : 'Forgot password?'}</Link>
          </div>
          <div className="relative">
            <input id="login-password" className="input !pe-11" type={show ? 'text' : 'password'} required minLength={12} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            <button type="button" onClick={() => setShow((v) => !v)} className="absolute end-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg" style={{ color: 'var(--muted)' }}
              aria-label={show ? (ar ? 'إخفاء كلمة المرور' : 'Hide password') : (ar ? 'إظهار كلمة المرور' : 'Show password')} aria-pressed={show}>
              {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>
        <Button type="submit" className="w-full" disabled={loading}>{loading ? '…' : t.auth.login}</Button>
        <SocialLogin onError={setError} />
        <p className="text-center text-sm" style={{ color: 'var(--muted)' }}>
          {t.auth.noAccount} <Link className="font-semibold" style={{ color: 'var(--accent-strong)' }} to="/register">{t.nav.register}</Link>
          {' · '}
          <Link className="font-semibold" style={{ color: 'var(--accent-strong)' }} to="/register/seller">{t.nav.sellerLogin}</Link>
        </p>
      </form>
      <DemoAccounts onPick={(e, p) => { setEmail(e); setPassword(p) }} />
    </AuthShell>
  )
}
