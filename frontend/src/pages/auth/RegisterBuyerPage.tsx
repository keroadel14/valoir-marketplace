import { FormEvent, useState, useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useI18n } from '@/i18n'
import { authApi } from '@/api/auth'
import { getErrorMessage } from '@/api/client'
import { useAuth } from '@/stores/auth'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Check, Eye, EyeOff, Lock, Mail, User, AlertCircle } from 'lucide-react'

export function RegisterBuyerPage() {
  const { t, lang } = useI18n()
  const setAuth = useAuth((s) => s.setAuth)
  const nav = useNavigate()
  const [form, setForm] = useState({
    email: '',
    password: '',
    fullName: '',
    acceptTerms: false,
    acceptPrivacyPolicy: false,
  })
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  // Live password rules evaluation
  const rules = useMemo(() => {
    const p = form.password
    return {
      length: p.length >= 12,
      upper: /[A-Z]/.test(p),
      lower: /[a-z]/.test(p),
      digit: /[0-9]/.test(p),
      symbol: /[^a-zA-Z0-9]/.test(p),
    }
  }, [form.password])

  const isValidPassword = Object.values(rules).every(Boolean)
  const fulfilledCount = Object.values(rules).filter(Boolean).length

  const strengthLabel = useMemo(() => {
    if (form.password.length === 0) return ''
    if (fulfilledCount <= 2) return lang === 'ar' ? 'ضعيفة' : 'Weak'
    if (fulfilledCount <= 4) return lang === 'ar' ? 'متوسطة' : 'Moderate'
    return lang === 'ar' ? 'آمنة وقوية' : 'Strong & Secure'
  }, [fulfilledCount, form.password, lang])

  const parseServerErrors = (rawError: string) => {
    if (!rawError) return []
    return rawError.split(';').map((s) => s.trim()).filter(Boolean)
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!isValidPassword) {
      setError(
        lang === 'ar'
          ? 'يرجى استيفاء جميع شروط أمان كلمة المرور الموضحة أدناه.'
          : 'Please fulfill all password security requirements below.'
      )
      return
    }
    setError('')
    setLoading(true)
    try {
      const res = await authApi.registerBuyer({ ...form, preferredLanguage: lang })
      setAuth(res)
      nav('/account')
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="container-lux auth-page flex min-h-[80vh] items-center justify-center py-12 sm:py-16">
      <div className="w-full max-w-md">
        
        {/* Editorial Heading */}
        <div className="text-center mb-8">
          <div className="inline-flex h-10 w-10 items-center justify-center rounded-sm border border-champagne/40 bg-champagne/10 text-champagne font-display text-xl font-bold mb-3">
            V
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-medium tracking-wide text-[var(--text)]">
            {t.auth.buyerRegister}
          </h1>
          <p className="mt-2 text-xs uppercase tracking-[0.2em] text-[var(--muted)] font-light">
            {lang === 'ar' ? 'انضم إلى مجتمع مقتني القطع الفاخرة' : 'Exclusive Access to Curated Luxury'}
          </p>
        </div>

        {/* Card Form */}
        <form
          onSubmit={onSubmit}
          className="rounded-sm border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8 shadow-xl space-y-5"
        >
          {error && (
            <div className="rounded-sm border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-500">
              <div className="flex items-center gap-2 font-medium mb-1">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{lang === 'ar' ? 'تنبيه في البيانات' : 'Submission Alert'}</span>
              </div>
              <ul className="list-disc list-inside space-y-0.5 ps-1 text-[11px] text-red-400">
                {parseServerErrors(error).map((msg, idx) => (
                  <li key={idx}>{msg}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Full Name */}
          <div>
            <label className="mb-1.5 block text-[11px] uppercase tracking-wider font-medium text-[var(--text)]">
              {t.auth.fullName}
            </label>
            <div className="relative">
              <User className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--muted)]" />
              <Input
                placeholder={lang === 'ar' ? 'الاسم بالكامل' : 'Full Name'}
                className="ps-9"
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              />
            </div>
          </div>

          {/* Email */}
          <div>
            <label className="mb-1.5 block text-[11px] uppercase tracking-wider font-medium text-[var(--text)]">
              {t.auth.email}
            </label>
            <div className="relative">
              <Mail className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--muted)]" />
              <Input
                type="email"
                placeholder="name@luxurydomain.com"
                className="ps-9"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
          </div>

          {/* Password with Eye Toggle & Strength Checklist */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-[11px] uppercase tracking-wider font-medium text-[var(--text)]">
                {t.auth.password}
              </label>
              {strengthLabel && (
                <span className={`text-[10px] uppercase tracking-wider font-medium ${
                  fulfilledCount === 5 ? 'text-champagne' : fulfilledCount >= 3 ? 'text-amber-400' : 'text-red-400'
                }`}>
                  {strengthLabel}
                </span>
              )}
            </div>
            
            <div className="relative">
              <Lock className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--muted)]" />
              <Input
                type={showPassword ? 'text' : 'password'}
                placeholder="••••••••••••"
                className="ps-9 pe-10"
                required
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute end-3 top-1/2 -translate-y-1/2 text-[var(--muted)] hover:text-[var(--text)] transition-colors p-1"
                aria-label={lang === 'ar' ? 'إظهار أو إخفاء كلمة المرور' : 'Toggle password visibility'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            {/* Strength Meter Bar */}
            {form.password.length > 0 && (
              <div className="mt-2 grid grid-cols-5 gap-1">
                {[1, 2, 3, 4, 5].map((step) => (
                  <div
                    key={step}
                    className={`h-1 rounded-full transition-all duration-300 ${
                      step <= fulfilledCount
                        ? fulfilledCount === 5
                          ? 'bg-champagne'
                          : fulfilledCount >= 3
                          ? 'bg-amber-400'
                          : 'bg-red-400'
                        : 'bg-[var(--border)]'
                    }`}
                  />
                ))}
              </div>
            )}

            {/* Live Interactive Requirements Checklist */}
            <div className="mt-3 rounded-sm border border-[var(--border)]/60 bg-[var(--bg)]/50 p-3 space-y-1.5 text-[11px]">
              <p className="text-[10px] uppercase tracking-wider text-[var(--muted)] font-medium mb-1">
                {lang === 'ar' ? 'معايير أمان كلمة المرور:' : 'Security Requirements:'}
              </p>
              
              <div className={`flex items-center gap-2 ${rules.length ? 'text-champagne font-medium' : 'text-[var(--muted)]'}`}>
                {rules.length ? <Check className="h-3.5 w-3.5 text-champagne shrink-0" /> : <span className="h-1.5 w-1.5 rounded-full bg-[var(--border)] ms-1 me-1 shrink-0" />}
                <span>{lang === 'ar' ? '12 حرفاً على الأقل' : 'At least 12 characters'}</span>
              </div>

              <div className={`flex items-center gap-2 ${rules.upper ? 'text-champagne font-medium' : 'text-[var(--muted)]'}`}>
                {rules.upper ? <Check className="h-3.5 w-3.5 text-champagne shrink-0" /> : <span className="h-1.5 w-1.5 rounded-full bg-[var(--border)] ms-1 me-1 shrink-0" />}
                <span>{lang === 'ar' ? 'حرف كبير واحد على الأقل (A-Z)' : 'One uppercase letter (A-Z)'}</span>
              </div>

              <div className={`flex items-center gap-2 ${rules.lower ? 'text-champagne font-medium' : 'text-[var(--muted)]'}`}>
                {rules.lower ? <Check className="h-3.5 w-3.5 text-champagne shrink-0" /> : <span className="h-1.5 w-1.5 rounded-full bg-[var(--border)] ms-1 me-1 shrink-0" />}
                <span>{lang === 'ar' ? 'حرف صغير واحد على الأقل (a-z)' : 'One lowercase letter (a-z)'}</span>
              </div>

              <div className={`flex items-center gap-2 ${rules.digit ? 'text-champagne font-medium' : 'text-[var(--muted)]'}`}>
                {rules.digit ? <Check className="h-3.5 w-3.5 text-champagne shrink-0" /> : <span className="h-1.5 w-1.5 rounded-full bg-[var(--border)] ms-1 me-1 shrink-0" />}
                <span>{lang === 'ar' ? 'رقم واحد على الأقل (0-9)' : 'One number (0-9)'}</span>
              </div>

              <div className={`flex items-center gap-2 ${rules.symbol ? 'text-champagne font-medium' : 'text-[var(--muted)]'}`}>
                {rules.symbol ? <Check className="h-3.5 w-3.5 text-champagne shrink-0" /> : <span className="h-1.5 w-1.5 rounded-full bg-[var(--border)] ms-1 me-1 shrink-0" />}
                <span>{lang === 'ar' ? 'رمز أو علامة ترقيم خاصة (!@#$%^&*)' : 'One special character (!@#$%^&*)'}</span>
              </div>
            </div>
          </div>

          {/* Legal */}
          <div className="space-y-2.5 pt-1 border-t border-[var(--border)]/60">
            <label className="flex items-start gap-2.5 text-xs text-[var(--muted)] cursor-pointer hover:text-[var(--text)] transition-colors">
              <input
                type="checkbox"
                required
                className="mt-0.5 rounded border-[var(--border)] text-champagne focus:ring-champagne"
                checked={form.acceptTerms}
                onChange={(e) => setForm({ ...form, acceptTerms: e.target.checked })}
              />
              <span>{t.auth.acceptTerms}</span>
            </label>
            <label className="flex items-start gap-2.5 text-xs text-[var(--muted)] cursor-pointer hover:text-[var(--text)] transition-colors">
              <input
                type="checkbox"
                required
                className="mt-0.5 rounded border-[var(--border)] text-champagne focus:ring-champagne"
                checked={form.acceptPrivacyPolicy}
                onChange={(e) => setForm({ ...form, acceptPrivacyPolicy: e.target.checked })}
              />
              <span>{t.auth.acceptPrivacy}</span>
            </label>
          </div>

          {/* Submit */}
          <Button
            type="submit"
            className="w-full py-2.5 text-xs uppercase tracking-[0.2em] font-semibold"
            disabled={loading || !isValidPassword}
          >
            {loading ? (lang === 'ar' ? 'جاري التحقق والتسجيل...' : 'Creating Account...') : t.nav.register}
          </Button>

          {/* Login Link */}
          <p className="text-center text-xs text-[var(--muted)] pt-2">
            {t.auth.hasAccount}{' '}
            <Link to="/login" className="font-medium text-champagne hover:underline">
              {t.nav.login}
            </Link>
          </p>
        </form>

      </div>
    </div>
  )
}
