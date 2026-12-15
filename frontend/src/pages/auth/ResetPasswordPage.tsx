import { FormEvent, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AlertCircle, CheckCircle2 } from 'lucide-react'
import { useI18n } from '@/i18n'
import { authApi } from '@/api/auth'
import { getErrorMessage } from '@/api/client'
import { Button } from '@/components/ui/Button'
import { AuthShell } from './AuthShell'

export function ResetPasswordPage() {
  const { lang } = useI18n()
  const ar = lang === 'ar'
  const [params] = useSearchParams()
  const nav = useNavigate()
  const email = params.get('email') ?? ''
  const token = params.get('token') ?? ''
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const [loading, setLoading] = useState(false)

  const invalidLink = !email || !token
  const mismatch = confirm.length > 0 && password !== confirm

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (password !== confirm) return
    setError('')
    setLoading(true)
    try {
      await authApi.resetPassword({ email, token, newPassword: password })
      setDone(true)
      setTimeout(() => nav('/login'), 2500)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell
      title={ar ? 'كلمة مرور جديدة' : 'Choose a new password'}
      subtitle={ar ? 'اختر كلمة مرور قوية من 12 حرفاً على الأقل.' : 'Use a strong password of at least 12 characters.'}
      panelTitle={ar ? 'خطوة أخيرة' : 'One last step'}
      panelText={ar ? 'بعد التغيير سيتم تسجيل خروجك من كل الأجهزة.' : 'After the change you will be signed out of every device.'}
    >
      {done ? (
        <div className="space-y-3 text-center" role="status">
          <CheckCircle2 className="mx-auto h-10 w-10" style={{ color: 'var(--success)' }} />
          <p className="font-display text-xl font-semibold">{ar ? 'تم تغيير كلمة المرور' : 'Password changed'}</p>
          <p className="text-sm" style={{ color: 'var(--muted)' }}>{ar ? 'سننقلك إلى تسجيل الدخول…' : 'Taking you to sign in…'}</p>
          <Link to="/login" className="btn-gold w-full px-6 py-2.5">{ar ? 'تسجيل الدخول' : 'Sign in'}</Link>
        </div>
      ) : invalidLink ? (
        <div className="space-y-4 text-center" role="alert">
          <p className="text-sm" style={{ color: 'var(--danger)' }}>{ar ? 'رابط إعادة التعيين غير صالح.' : 'This reset link is not valid.'}</p>
          <Link to="/forgot-password" className="btn-gold w-full px-6 py-2.5">{ar ? 'اطلب رابطاً جديداً' : 'Request a new link'}</Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-5">
          {error && (
            <div role="alert" className="flex items-start gap-2 rounded-xl border p-3 text-sm" style={{ borderColor: 'color-mix(in srgb, var(--danger) 40%, transparent)', background: 'color-mix(in srgb, var(--danger) 10%, transparent)', color: 'var(--danger)' }}>
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /><span>{error}</span>
            </div>
          )}
          <p className="text-xs" style={{ color: 'var(--muted)' }}>{email}</p>
          <div>
            <label htmlFor="rp-pass" className="mb-1.5 block text-xs font-bold uppercase tracking-wider">{ar ? 'كلمة المرور الجديدة' : 'New password'}</label>
            <input id="rp-pass" className="input" type="password" required minLength={12} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <div>
            <label htmlFor="rp-confirm" className="mb-1.5 block text-xs font-bold uppercase tracking-wider">{ar ? 'تأكيد كلمة المرور' : 'Confirm password'}</label>
            <input id="rp-confirm" className="input" type="password" required minLength={12} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} aria-invalid={mismatch} />
            {mismatch && <p role="alert" className="mt-1.5 text-xs" style={{ color: 'var(--danger)' }}>{ar ? 'كلمتا المرور غير متطابقتين.' : 'The passwords do not match.'}</p>}
          </div>
          <Button type="submit" className="w-full" disabled={loading || mismatch}>{loading ? '…' : ar ? 'تغيير كلمة المرور' : 'Change password'}</Button>
        </form>
      )}
    </AuthShell>
  )
}
