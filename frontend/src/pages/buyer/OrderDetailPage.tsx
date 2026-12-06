import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { buyerApi } from '@/api/buyer'
import { getErrorMessage } from '@/api/client'
import { Spinner } from '@/components/ui/Spinner'
import { useI18n } from '@/i18n'

const money = (n: number) => `$${Number(n || 0).toLocaleString()}`

export function OrderDetailPage() {
  const { lang } = useI18n()
  const ar = lang === 'ar'
  const { id = '' } = useParams()
  const { data, isLoading, error } = useQuery({
    queryKey: ['buyer-order', id],
    queryFn: () => buyerApi.getOrder(id),
    enabled: !!id,
  })

  if (isLoading) return <div className="flex justify-center py-12"><Spinner /></div>
  if (error) {
    return (
      <div className="space-y-3">
        <p role="alert" className="text-sm text-red-600">{getErrorMessage(error)}</p>
        <Link className="text-sm text-champagne" to="/account/orders">{ar ? 'العودة إلى الطلبات' : '← Back to orders'}</Link>
      </div>
    )
  }
  if (!data) return null

  return (
    <div className="space-y-6">
      <Link className="text-sm text-champagne" to="/account/orders">{ar ? 'العودة إلى الطلبات' : '← Back to orders'}</Link>
      <div>
        <h2 className="font-display text-2xl">{data.orderNumber}</h2>
        <p className="text-sm text-[var(--muted)]">
          {new Date(data.createdAt).toLocaleString()} · <span data-testid="order-status">{data.status}</span>
        </p>
        {data.status === 'PendingPayment' && (
          <p className="mt-2 text-xs text-amber-600">
            {ar ? 'في انتظار تأكيد الدفع' : 'Awaiting payment confirmation'}
            {data.expiresAt ? `${ar ? ' — المخزون محجوز حتى ' : ' — stock is held until '}${new Date(data.expiresAt).toLocaleTimeString()}.` : '.'}
          </p>
        )}
      </div>

      {data.vendorOrders.map((vo) => (
        <section key={vo.id} className="card space-y-3 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="uppercase tracking-wider text-[var(--muted)]">{ar ? 'الشحنة ·' : 'Shipment ·'} {vo.status}</span>
            {vo.trackingNumber && (
              <span className="font-mono text-xs text-champagne">
                {vo.carrier ? `${vo.carrier}: ` : ''}{vo.trackingNumber}
              </span>
            )}
          </div>
          <ul className="divide-y divide-[var(--border)] text-sm">
            {vo.items.map((i) => (
              <li key={i.id} className="flex justify-between gap-4 py-2">
                <span>{i.productTitle} × {i.quantity}</span>
                <span>{money(i.unitPrice * i.quantity)}</span>
              </li>
            ))}
          </ul>
          <p className="text-right text-sm font-medium">{money(vo.subtotal)}</p>
        </section>
      ))}

      <div className="space-y-1 text-right text-sm">
        <p className="text-[var(--muted)]">{ar ? 'الشحن:' : 'Shipping:'} {money(data.shippingAmount)}</p>
        <p className="font-display text-xl">{ar ? 'الإجمالي:' : 'Total:'} {money(data.totalAmount)}</p>
      </div>
    </div>
  )
}
