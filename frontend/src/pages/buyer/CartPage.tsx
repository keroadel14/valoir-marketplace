import { Link } from 'react-router-dom'
import { Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react'
import { useI18n } from '@/i18n'
import { useCart } from '@/stores/cart'
import { EmptyBlock } from '@/components/dashboard/ui'

export function CartPage() {
  const { t, lang } = useI18n()
  const ar = lang === 'ar'
  const { items, remove, updateQty, subtotal } = useCart()

  if (items.length === 0) {
    return (
      <div className="container-lux py-16">
        <EmptyBlock icon={<ShoppingBag className="h-6 w-6" />} title={t.cart.empty} text={ar ? 'أضف قطعاً من المتجر لتبدأ.' : 'Add pieces from the shop to get started.'}
          action={<Link to="/shop" className="btn-gold px-6 py-2.5">{t.cart.continue}</Link>} />
      </div>
    )
  }
  return (
    <div className="container-lux py-10 md:py-14">
      <h1 className="section-title mb-8">{t.cart.title} <span className="text-lg font-medium" style={{ color: 'var(--muted)' }}>({items.length})</span></h1>
      <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
        <ul className="space-y-4">
          {items.map((i) => (
            <li key={`${i.productId}-${i.variantId}`} className="card flex flex-wrap items-center justify-between gap-4 p-5">
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{i.title}</p>
                <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>${i.price.toLocaleString()}</p>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center rounded-full border" style={{ borderColor: 'var(--border)' }}>
                  <button type="button" className="grid h-9 w-9 place-items-center" aria-label={ar ? 'تقليل' : 'Decrease'} onClick={() => updateQty(i.productId, Math.max(1, i.quantity - 1), i.variantId)}><Minus className="h-3.5 w-3.5" /></button>
                  <input className="w-12 bg-transparent text-center text-sm font-bold outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none" type="number" min={1} value={i.quantity} aria-label={ar ? 'الكمية' : 'Quantity'}
                    onChange={(e) => updateQty(i.productId, Number(e.target.value), i.variantId)} />
                  <button type="button" className="grid h-9 w-9 place-items-center" aria-label={ar ? 'زيادة' : 'Increase'} onClick={() => updateQty(i.productId, i.quantity + 1, i.variantId)}><Plus className="h-3.5 w-3.5" /></button>
                </div>
                <p className="w-24 text-end font-bold" style={{ color: 'var(--accent-strong)' }}>${(i.price * i.quantity).toLocaleString()}</p>
                <button type="button" className="grid h-9 w-9 place-items-center rounded-full transition hover:bg-[color-mix(in_srgb,var(--danger)_12%,transparent)]" style={{ color: 'var(--danger)' }} onClick={() => remove(i.productId, i.variantId)} aria-label={t.cart.remove} title={t.cart.remove}>
                  <Trash2 className="h-4 w-4" /><span className="sr-only">{t.cart.remove}</span>
                </button>
              </div>
            </li>
          ))}
        </ul>
        <aside className="card h-fit space-y-4 p-6 lg:sticky lg:top-24">
          <h2 className="font-display text-xl font-semibold">{ar ? 'ملخص الطلب' : 'Order summary'}</h2>
          <div className="flex justify-between text-sm"><span style={{ color: 'var(--muted)' }}>{t.cart.subtotal}</span><span className="text-lg font-bold">${subtotal().toLocaleString()}</span></div>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>{t.buyerPages.checkoutNotice}</p>
          <Link to="/checkout" className="btn-gold w-full px-6 py-3">{t.cart.checkout}</Link>
          <Link to="/shop" className="block text-center text-sm font-semibold" style={{ color: 'var(--accent-strong)' }}>{t.cart.continue}</Link>
        </aside>
      </div>
    </div>
  )
}
