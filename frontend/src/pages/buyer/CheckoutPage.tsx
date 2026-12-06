import { FormEvent, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useI18n } from '@/i18n'
import { useCart } from '@/stores/cart'
import { useAuth } from '@/stores/auth'
import { buyerApi, type Address } from '@/api/buyer'
import { getErrorMessage } from '@/api/client'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'

export function CheckoutPage() {
  const { t, lang } = useI18n()
  const { items, subtotal, clear } = useCart()
  const user = useAuth((s) => s.user)
  const nav = useNavigate()
  const [addresses, setAddresses] = useState<Address[]>([])
  const [addressId, setAddressId] = useState<string>('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<string>('')

  useEffect(() => {
    if (!user) return
    buyerApi
      .listAddresses()
      .then((list) => {
        setAddresses(list)
        const preferred = list.find((a) => a.isDefault) ?? list[0]
        if (preferred) setAddressId((cur) => cur || preferred.id)
      })
      .catch(() => setAddresses([]))
  }, [user])

  if (!user) {
    return (
      <div className="container-lux py-16 text-center">
        <p className="mb-4">{lang === 'ar' ? 'سجّل الدخول لإتمام الطلب.' : 'Sign in to checkout.'}</p>
        <Link to="/login" className="text-champagne">{t.nav.login}</Link>
      </div>
    )
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const lines = items
        .filter((i) => i.variantId)
        .map((i) => ({ variantId: i.variantId!, quantity: i.quantity }))
      if (lines.length === 0) {
        setError(lang === 'ar' ? 'يجب أن يحتوي كل منتج في السلة على معرّف نسخة صالح من الكتالوج. أضف المنتجات من صفحة تفاصيل المنتج.' : 'Cart lines require a product variant id from the catalog API. Add items from a live product detail page.')
        return
      }
      const res = await buyerApi.createOrder({
        shippingAddressId: addressId || undefined,
        lines,
        shippingAmount: 0,
      })
      setResult(lang === 'ar' ? `تم إنشاء الطلب ${res.orderNumber} · الإجمالي $${res.totalAmount}` : `Order ${res.orderNumber} created · total $${res.totalAmount}`)
      clear()
      nav(`/account/orders/${res.orderId}`)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="container-lux max-w-2xl py-12">
      <p className="dashboard-eyebrow">{lang === 'ar' ? 'الخطوة الأخيرة' : 'FINAL STEP'}</p><h1 className="section-title mb-6">{lang === 'ar' ? 'إتمام الطلب' : 'Checkout'}</h1>
      <form onSubmit={onSubmit} className="card space-y-4 p-6">
        <p className="text-sm text-[var(--muted)]">
          {lang === 'ar' ? 'يقوم الخادم بحساب الإجمالي وحجز المخزون لمدة 10 دقائق. الدفع يستخدم Stripe بوضع الاختبار أو PaymentIntent تجريبي، ولا يتم تأكيد الدفع دون تأكيد مزود الخدمة.' : 'Server calculates totals and reserves inventory (10 min). Payment uses Stripe test/mock PaymentIntent — not a simulated success without provider confirmation.'}
        </p>
        {error && <p className="text-sm text-red-600">{error}</p>}
        {result && <p className="text-sm text-green-700">{result}</p>}
        <div>
          <label className="mb-1 block text-xs uppercase tracking-wider">{lang === 'ar' ? 'عنوان الشحن' : 'Shipping address'}</label>
          <select className="input" value={addressId} onChange={(e) => setAddressId(e.target.value)}>
            <option value="">{lang === 'ar' ? '— اختر —' : '— Select —'}</option>
            {addresses.map((a) => (
              <option key={a.id} value={a.id}>
                {a.label}: {a.line1}, {a.city}
              </option>
            ))}
          </select>
          <p className="mt-1 text-xs text-[var(--muted)]">
            {addresses.length === 0 ? (lang === 'ar' ? 'لا يوجد عنوان محفوظ. ' : 'You have no saved address yet. ') : ''}
            <Link to="/account/addresses" className="text-champagne">{lang === 'ar' ? 'إدارة العناوين' : 'Manage addresses'}</Link>
          </p>
        </div>
        <p className="text-sm">
          {t.cart.subtotal} ({lang === 'ar' ? 'تقديري من المتصفح' : 'client estimate'}): ${subtotal().toLocaleString()} — {lang === 'ar' ? 'الإجمالي النهائي من الخادم.' : 'final total from API.'}
        </p>
        <Button type="submit" className="w-full" disabled={loading || items.length === 0 || !addressId}>
          {lang === 'ar' ? 'تأكيد الطلب' : 'Place order'}
        </Button>
        <Link to="/cart" className="block text-center text-sm text-champagne">{t.common.back}</Link>
      </form>
    </div>
  )
}
