import { FormEvent, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useI18n } from '@/i18n'
import { useCart } from '@/stores/cart'
import { useAuth } from '@/stores/auth'
import { buyerApi, type Address } from '@/api/buyer'
import { getErrorMessage } from '@/api/client'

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
      <div className="container-lux py-20 text-center">
        <p className="mb-5 font-display text-2xl">{lang === 'ar' ? 'سجّل الدخول لإتمام الطلب.' : 'Sign in to checkout.'}</p>
        <Link to="/login" className="btn-gold px-7 py-2.5">{t.nav.login}</Link>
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

  const ar = lang === 'ar'
  return (
    <div className="container-lux py-10 md:py-14">
      <p className="eyebrow">{ar ? 'الخطوة الأخيرة' : 'Final step'}</p>
      <h1 className="section-title mb-8 mt-1">{ar ? 'إتمام الطلب' : 'Checkout'}</h1>
      <form onSubmit={onSubmit} className="grid gap-8 lg:grid-cols-[1fr_380px]">
        <section className="card space-y-5 p-6">
          <h2 className="font-display text-xl font-semibold">{ar ? 'عنوان الشحن' : 'Shipping address'}</h2>
          {error && <p role="alert" className="rounded-xl border p-3 text-sm" style={{ borderColor: 'color-mix(in srgb, var(--danger) 40%, transparent)', background: 'color-mix(in srgb, var(--danger) 10%, transparent)', color: 'var(--danger)' }}>{error}</p>}
          {result && <p className="text-sm" style={{ color: 'var(--success)' }}>{result}</p>}
          {addresses.length > 0 && (
            <div role="radiogroup" aria-label={ar ? 'عنوان الشحن' : 'Shipping address'} className="grid gap-3 sm:grid-cols-2">
              {addresses.map((a) => {
                const on = addressId === a.id
                return (
                  <button key={a.id} type="button" role="radio" aria-checked={on} onClick={() => setAddressId(a.id)} className="rounded-2xl border p-4 text-start transition hover:border-[color:var(--gold)]"
                    style={{ borderColor: on ? 'var(--gold)' : 'var(--border)', background: on ? 'var(--accent-soft)' : 'var(--surface)' }}>
                    <p className="text-sm font-bold">{a.label}{a.isDefault && <span className="ms-2 text-[10px] font-semibold uppercase" style={{ color: 'var(--accent)' }}>{ar ? 'افتراضي' : 'Default'}</span>}</p>
                    <p className="mt-1 text-xs leading-5" style={{ color: 'var(--muted)' }}>{a.fullName}<br />{a.line1}, {a.city} {a.postalCode}, {a.countryCode}</p>
                  </button>
                )
              })}
            </div>
          )}
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            {addresses.length === 0 ? (ar ? 'لا يوجد عنوان محفوظ. ' : 'You have no saved address yet. ') : ''}
            <Link to="/account/addresses" className="font-semibold" style={{ color: 'var(--accent-strong)' }}>{ar ? 'إدارة العناوين' : 'Manage addresses'}</Link>
          </p>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
            {ar ? 'يقوم الخادم بحساب الإجمالي وحجز المخزون لمدة 10 دقائق. الدفع يستخدم Stripe بوضع الاختبار ولا يتم سحب أي مبلغ حقيقي.' : 'The server calculates the total and holds stock for 10 minutes. Payment runs in Stripe test mode, so no real money is charged.'}
          </p>
        </section>

        <aside className="card h-fit space-y-4 p-6 lg:sticky lg:top-24">
          <h2 className="font-display text-xl font-semibold">{ar ? 'ملخص الطلب' : 'Order summary'}</h2>
          <ul className="max-h-60 space-y-2 overflow-y-auto text-sm">
            {items.map((i) => (
              <li key={`${i.productId}-${i.variantId}`} className="flex justify-between gap-3"><span className="min-w-0 truncate">{i.title} × {i.quantity}</span><span className="font-semibold">${(i.price * i.quantity).toLocaleString()}</span></li>
            ))}
          </ul>
          <div className="flex justify-between border-t pt-4 text-sm" style={{ borderColor: 'var(--border)' }}>
            <span style={{ color: 'var(--muted)' }}>{t.cart.subtotal} ({ar ? 'تقديري' : 'estimate'})</span><span className="text-lg font-bold">${subtotal().toLocaleString()}</span>
          </div>
          <button type="submit" className="btn-gold w-full px-6 py-3" disabled={loading || items.length === 0 || !addressId}>{loading ? '…' : ar ? 'تأكيد الطلب' : 'Place order'}</button>
          <Link to="/cart" className="block text-center text-sm font-semibold" style={{ color: 'var(--accent-strong)' }}>{t.common.back}</Link>
        </aside>
      </form>
    </div>
  )
}
