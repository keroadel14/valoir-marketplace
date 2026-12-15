import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { Check } from 'lucide-react'
import { buyerApi } from '@/api/buyer'
import { getErrorMessage } from '@/api/client'
import { useI18n } from '@/i18n'
import { Skeleton, Panel, StatusBadge, EmptyBlock } from '@/components/dashboard/ui'

const money = (n: number) => `$${Number(n || 0).toLocaleString()}`
const STEPS = ['PendingPayment', 'Paid', 'Shipped', 'Delivered'] as const

export function OrderDetailPage() {
  const { lang } = useI18n()
  const ar = lang === 'ar'
  const { id = '' } = useParams()
  const { data, isLoading, error } = useQuery({ queryKey: ['buyer-order', id], queryFn: () => buyerApi.getOrder(id), enabled: !!id })

  if (isLoading) return <div className="space-y-4"><Skeleton className="h-10 w-64" /><Skeleton className="h-40 w-full" /></div>
  if (error) {
    return (
      <div className="space-y-3">
        <p role="alert" className="text-sm" style={{ color: 'var(--danger)' }}>{getErrorMessage(error)}</p>
        <Link className="text-sm font-semibold" style={{ color: 'var(--accent-strong)' }} to="/account/orders">← Back to orders</Link>
      </div>
    )
  }
  if (!data) return <EmptyBlock title={ar ? 'الطلب غير موجود' : 'Order not found'} />

  const stepIndex = Math.max(0, STEPS.indexOf(data.status as (typeof STEPS)[number]))
  const cancelled = data.status === 'Cancelled' || data.status === 'Refunded'
  const stepLabel: Record<string, string> = { PendingPayment: ar ? 'بانتظار الدفع' : 'Pending payment', Paid: ar ? 'مدفوع' : 'Paid', Shipped: ar ? 'تم الشحن' : 'Shipped', Delivered: ar ? 'تم التسليم' : 'Delivered' }

  return (
    <div className="space-y-6">
      <Link className="text-sm font-semibold" style={{ color: 'var(--accent-strong)' }} to="/account/orders">← Back to orders</Link>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold">{data.orderNumber}</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
            {new Date(data.createdAt).toLocaleString(lang)} · <span data-testid="order-status">{data.status}</span>
          </p>
        </div>
        <StatusBadge status={data.status} />
      </div>

      {data.status === 'PendingPayment' && (
        <p className="rounded-xl border p-3.5 text-sm" style={{ borderColor: 'color-mix(in srgb, var(--warning) 45%, transparent)', background: 'color-mix(in srgb, var(--warning) 12%, transparent)', color: 'var(--accent-strong)' }}>
          Awaiting payment confirmation
          {data.expiresAt ? ` — stock is held until ${new Date(data.expiresAt).toLocaleTimeString()}.` : '.'}
        </p>
      )}

      {!cancelled && (
        <ol className="card flex items-center justify-between gap-2 p-5" aria-label={ar ? 'تقدم الطلب' : 'Order progress'}>
          {STEPS.map((s, i) => {
            const done = i <= stepIndex
            return (
              <li key={s} className="flex flex-1 flex-col items-center gap-2 text-center">
                <span className="grid h-9 w-9 place-items-center rounded-full text-xs font-bold" style={done ? { background: 'var(--gold-gradient)', color: 'var(--on-gold)' } : { background: 'var(--surface-2)', color: 'var(--muted)' }}>
                  {done ? <Check className="h-4 w-4" /> : i + 1}
                </span>
                <span className="text-[11px] font-semibold" style={{ color: done ? 'var(--text)' : 'var(--muted)' }}>{stepLabel[s]}</span>
              </li>
            )
          })}
        </ol>
      )}

      {data.vendorOrders.map((vo) => (
        <Panel key={vo.id} title={<span className="text-base">Shipment · {vo.status}</span>}
          action={vo.trackingNumber ? <span className="font-mono text-xs font-semibold" style={{ color: 'var(--accent-strong)' }}>{vo.carrier ? `${vo.carrier}: ` : ''}{vo.trackingNumber}</span> : undefined}>
          <ul className="divide-y divide-[var(--border)] text-sm">
            {vo.items.map((i) => (
              <li key={i.id} className="flex justify-between gap-4 py-3">
                <span>{i.productTitle} × {i.quantity}</span>
                <span className="font-semibold">{money(i.unitPrice * i.quantity)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-end text-sm font-semibold">{money(vo.subtotal)}</p>
        </Panel>
      ))}

      <div className="card ms-auto max-w-sm space-y-1 p-5 text-end text-sm">
        <p style={{ color: 'var(--muted)' }}>Shipping: {money(data.shippingAmount)}</p>
        <p className="font-display text-2xl font-semibold">Total: {money(data.totalAmount)}</p>
      </div>
    </div>
  )
}
