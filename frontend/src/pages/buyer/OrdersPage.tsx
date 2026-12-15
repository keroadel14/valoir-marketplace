import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ShoppingBag } from 'lucide-react'
import { buyerApi, type BuyerOrderListItem } from '@/api/buyer'
import { useI18n } from '@/i18n'
import { getErrorMessage } from '@/api/client'
import { localizeStatus } from '@/utils/status'
import { PageHeader, Panel, StatusBadge } from '@/components/dashboard/ui'
import { DataTable, type Column } from '@/components/dashboard/DataTable'

export function OrdersPage() {
  const { t, lang } = useI18n()
  const ar = lang === 'ar'
  const [status, setStatus] = useState('All')
  const { data, isLoading, error } = useQuery({ queryKey: ['buyer-orders'], queryFn: () => buyerApi.listOrders({ page: 1 }) })

  const all = data?.items ?? []
  const rows = status === 'All' ? all : all.filter((o) => o.status === status)
  const columns: Column<BuyerOrderListItem>[] = [
    { key: 'no', header: ar ? 'رقم الطلب' : 'Order', sortValue: (o) => o.orderNumber, render: (o) => <span className="font-mono text-xs font-semibold">{o.orderNumber}</span> },
    { key: 'date', header: ar ? 'التاريخ' : 'Date', sortValue: (o) => Date.parse(o.createdAt), render: (o) => new Date(o.createdAt).toLocaleString(lang, { dateStyle: 'medium', timeStyle: 'short' }) },
    { key: 'amt', header: ar ? 'الإجمالي' : 'Total', sortValue: (o) => Number(o.totalAmount), render: (o) => <span className="font-semibold">${Number(o.totalAmount).toLocaleString()}</span> },
    { key: 'st', header: ar ? 'الحالة' : 'Status', sortValue: (o) => o.status, render: (o) => <StatusBadge status={o.status} /> },
    { key: 'act', header: '', render: (o) => <div className="text-end"><Link className="font-semibold" style={{ color: 'var(--accent-strong)' }} to={`/account/orders/${o.id}`}>{t.buyerPages.details}</Link></div> },
  ]
  return (
    <div className="space-y-6">
      <PageHeader title={t.buyer.orders} subtitle={ar ? 'كل مشترياتك وحالتها.' : 'Every purchase and where it stands.'} />
      {error ? <p role="alert" className="rounded-xl border p-3.5 text-sm" style={{ borderColor: 'color-mix(in srgb, var(--danger) 40%, transparent)', color: 'var(--danger)' }}>{getErrorMessage(error)}</p> : null}
      <div className="flex flex-wrap gap-2" role="group" aria-label={ar ? 'تصفية الحالة' : 'Status filter'}>
        {['All', 'PendingPayment', 'Paid', 'Shipped', 'Delivered', 'Cancelled'].map((k) => (
          <button key={k} type="button" aria-pressed={status === k} className={`chip ${status === k ? 'is-active' : ''}`} onClick={() => setStatus(k)}>{k === 'All' ? (ar ? 'الكل' : 'All') : localizeStatus(k, lang)}</button>
        ))}
      </div>
      <Panel bodyClassName="!p-0">
        <DataTable rows={rows} columns={columns} rowKey={(o) => o.id} loading={isLoading} pageSize={8} initialSort={{ key: 'date', dir: 'desc' }}
          searchText={(o) => o.orderNumber} searchPlaceholder={ar ? 'ابحث برقم الطلب…' : 'Search by order number…'}
          emptyTitle={t.buyerPages.noOrders}
          emptyText={ar ? 'ابدأ التسوق لتظهر طلباتك هنا.' : 'Start shopping and your orders will show up here.'}
          emptyAction={<Link className="btn-gold px-5 py-2 text-sm" to="/shop"><ShoppingBag className="h-4 w-4" />{t.buyerPages.browseCollection}</Link>} />
      </Panel>
    </div>
  )
}
