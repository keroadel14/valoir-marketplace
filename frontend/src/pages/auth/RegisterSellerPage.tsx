import { FormEvent, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useI18n } from '@/i18n'
import { authApi } from '@/api/auth'
import { getErrorMessage } from '@/api/client'
import { useAuth } from '@/stores/auth'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { AuthShell } from './AuthShell'

export function RegisterSellerPage() {
  const { t, lang } = useI18n()
  const setAuth = useAuth((s) => s.setAuth)
  const nav = useNavigate()
  const [form, setForm] = useState({
    email: '', password: '', fullName: '', storeName: '', slug: '',
    tradeLicenseOrVatId: '', acceptTerms: false, acceptPrivacyPolicy: false, acceptVendorAgreement: false,
  })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res = await authApi.registerVendor({ ...form, preferredLanguage: lang })
      setAuth(res)
      nav('/seller')
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell wide
      title={t.auth.sellerRegister}
      subtitle={lang === 'ar' ? 'تبدأ حالة البوتيك قيد المراجعة حتى اعتمادها من الإدارة.' : 'Your boutique starts as pending until the platform approves it.'}
      panelTitle={lang === 'ar' ? 'افتح بوتيكك على فالوار' : 'Open your boutique on VALOIR'}
      panelText={lang === 'ar' ? 'أنشئ متجرك، أضف منتجاتك، وتابع طلباتك من لوحة تحكم واحدة.' : 'Create your store, list your pieces and manage orders from one dashboard.'}>
      <form onSubmit={onSubmit} className="space-y-4">
        {error && <p role="alert" className="rounded-xl border p-3 text-sm" style={{ borderColor: 'color-mix(in srgb, var(--danger) 40%, transparent)', color: 'var(--danger)' }}>{error}</p>}
        <Input placeholder={t.auth.fullName} required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
        <Input type="email" placeholder={t.auth.email} required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <Input type="password" placeholder={t.auth.password} required minLength={12} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        <Input placeholder={t.auth.storeName} required value={form.storeName} onChange={(e) => setForm({ ...form, storeName: e.target.value })} />
        <Input placeholder={t.auth.slug} required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} />
        <Input placeholder={lang === 'ar' ? 'الرقم الضريبي / السجل التجاري (اختياري)' : 'VAT / Trade license (optional)'} value={form.tradeLicenseOrVatId} onChange={(e) => setForm({ ...form, tradeLicenseOrVatId: e.target.value })} />
        <label className="flex gap-2 text-sm"><input type="checkbox" required checked={form.acceptTerms} onChange={(e) => setForm({ ...form, acceptTerms: e.target.checked })} />{t.auth.acceptTerms}</label>
        <label className="flex gap-2 text-sm"><input type="checkbox" required checked={form.acceptPrivacyPolicy} onChange={(e) => setForm({ ...form, acceptPrivacyPolicy: e.target.checked })} />{t.auth.acceptPrivacy}</label>
        <label className="flex gap-2 text-sm"><input type="checkbox" required checked={form.acceptVendorAgreement} onChange={(e) => setForm({ ...form, acceptVendorAgreement: e.target.checked })} />{t.auth.acceptVendor}</label>
        <Button type="submit" className="w-full" disabled={loading}>{t.nav.register}</Button>
        <p className="text-center text-sm"><Link to="/login" className="font-semibold" style={{ color: 'var(--accent-strong)' }}>{t.auth.hasAccount}</Link></p>
      </form>
    </AuthShell>
  )
}
