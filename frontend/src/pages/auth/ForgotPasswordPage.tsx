import { FormEvent, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, MailCheck } from 'lucide-react'
import { useI18n } from '@/i18n'
import { authApi } from '@/api/auth'
import { getErrorMessage } from '@/api/client'
import { Button } from '@/components/ui/Button'
import { AuthShell } from './AuthShell'

export function ForgotPasswordPage() {
  const { lang, t } = useI18n()
  const ar = lang === 'ar'
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [devLink, setDevLink] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res = await authApi.forgotPassword(email.trim())
      setDevLink(res.devResetLink)
      setSent(true)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell
      title={ar ? 'نسيت كلمة المرور؟' : 'Forgot your password?'}
      subtitle={ar ? 'أدخل بريدك الإلكتروني وسنرسل لك رابطاً لإعادة التعيين.' : 'Enter your e-mail and we will send you a reset link.'}
      panelTitle={ar ? 'استعد الوصول إلى حسابك' : 'Get back into your account'}
      panelText={ar ? 'الرابط صالح لمرة واحدة ويُنهي جلساتك الأخرى بعد تغيير كلمة المرور.' : 'The link works once and signs you out everywhere after the password changes.'}
    >
      {sent ? (
        <div className="space-y-4 text-center" role="status">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl" style={{ background: 'var(--accent-soft)', color: 'var(--accent-strong)' }}><MailCheck className="h-6 w-6" /></span>
          <p className="font-display text-xl font-semibold">{ar ? 'تحقق من بريدك' : 'Check your e-mail'}</p>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
            {ar ? 'إذا كان هذا البريد مسجلاً لدينا فقد أرسلنا إليه رابط إعادة التعيين.' : 'If this address belongs to an account, we have sent it a reset link.'}
          </p>
          {devLink && (
            <p className="rounded-xl border p-3 text-start text-xs leading-relaxed" style={{ borderColor: 'color-mix(in srgb, var(--warning) 45%, transparent)', background: 'color-mix(in srgb, var(--warning) 10%, transparent)' }}>
              <b>{ar ? 'وضع التطوير:' : 'Development mode:'}</b> {ar ? 'لا يوجد خادم بريد، استخدم هذا الرابط مباشرة:' : 'no e-mail server is configured, open this link directly:'}{' '}
              <a href={devLink} className="break-all font-semibold underline" style={{ color: 'var(--accent-strong)' }}>{devLink}</a>
            </p>
          )}
          <Link to="/login" className="btn-outline w-full px-6 py-2.5">{t.auth.login}</Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-5">
          {error && (
            <div role="alert" className="flex items-start gap-2 rounded-xl border p-3 text-sm" style={{ borderColor: 'color-mix(in srgb, var(--danger) 40%, transparent)', background: 'color-mix(in srgb, var(--danger) 10%, transparent)', color: 'var(--danger)' }}>
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /><span>{error}</span>
            </div>
          )}
          <div>
            <label htmlFor="fp-email" className="mb-1.5 block text-xs font-bold uppercase tracking-wider">{t.auth.email}</label>
            <input id="fp-email" className="input" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <Button type="submit" className="w-full" disabled={loading}>{loading ? '…' : ar ? 'إرسال رابط إعادة التعيين' : 'Send reset link'}</Button>
          <p className="text-center text-sm"><Link to="/login" className="font-semibold" style={{ color: 'var(--accent-strong)' }}>{ar ? 'العودة لتسجيل الدخول' : 'Back to sign in'}</Link></p>
        </form>
      )}
    </AuthShell>
  )
}
