import type { SellerOrderItem } from '@/api/seller'
import type { ChartPoint } from '@/components/charts/AreaChart'
import type { RangeKey } from '@/components/dashboard/ui'

const PAID = ['Paid', 'Processing', 'Shipped', 'Delivered']
const DAY = 86_400_000
export const isPaid = (o: Pick<SellerOrderItem, 'status'>) => PAID.includes(o.status)
export const rangeDays = (r: RangeKey) => (r === 'all' ? null : Number(r))

/** Orders created inside the range ending at `now`. */
export function inRange<T extends { createdAt: string }>(orders: T[], range: RangeKey, now = new Date()): T[] {
  const days = rangeDays(range)
  if (days == null) return orders
  const from = now.getTime() - days * DAY
  return orders.filter((o) => { const t = Date.parse(o.createdAt); return t >= from && t <= now.getTime() })
}

/** Orders created in the period immediately before the range (same length). Empty for "all". */
export function inPreviousRange<T extends { createdAt: string }>(orders: T[], range: RangeKey, now = new Date()): T[] {
  const days = rangeDays(range)
  if (days == null) return []
  const to = now.getTime() - days * DAY, from = to - days * DAY
  return orders.filter((o) => { const t = Date.parse(o.createdAt); return t >= from && t < to })
}

/** Percentage change, or null when there is nothing to compare with. */
export function pctChange(current: number, previous: number): number | null {
  return previous > 0 ? ((current - previous) / previous) * 100 : null
}

export const sumPaid = (orders: Pick<SellerOrderItem, 'status' | 'subtotal'>[]) =>
  orders.filter(isPaid).reduce((s, o) => s + Number(o.subtotal || 0), 0)

/** Sales (paid orders only) grouped for the chart: daily for 7/30 days, weekly for 90, monthly for all time. */
export function bucketSales(orders: SellerOrderItem[], range: RangeKey, now = new Date(), locale = 'en'): ChartPoint[] {
  const paid = orders.filter(isPaid)
  const fmt = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleDateString(locale, o)
  const days = rangeDays(range)

  if (days != null && days <= 30) {
    const step = days <= 7 ? 1 : 3            // 7 days → daily, 30 days → 3-day buckets
    const n = Math.ceil(days / step)
    const end = new Date(now); end.setHours(23, 59, 59, 999)
    const out: ChartPoint[] = []
    for (let i = n - 1; i >= 0; i--) {
      const stop = end.getTime() - i * step * DAY, start = stop - step * DAY
      const value = paid.filter((o) => { const t = Date.parse(o.createdAt); return t > start && t <= stop }).reduce((s, o) => s + Number(o.subtotal || 0), 0)
      out.push({ label: fmt(new Date(stop), { month: 'short', day: 'numeric' }), value })
    }
    return out
  }
  if (days != null) { // 90 → 13 weekly buckets
    const out: ChartPoint[] = []
    for (let w = 12; w >= 0; w--) {
      const stop = now.getTime() - w * 7 * DAY, start = stop - 7 * DAY
      const value = paid.filter((o) => { const t = Date.parse(o.createdAt); return t > start && t <= stop }).reduce((s, o) => s + Number(o.subtotal || 0), 0)
      out.push({ label: fmt(new Date(stop), { month: 'short', day: 'numeric' }), value })
    }
    return out
  }
  // all time → monthly, at most the last 12 months with data range
  if (paid.length === 0) return []
  const first = new Date(Math.min(...paid.map((o) => Date.parse(o.createdAt))))
  const startMonth = new Date(Math.max(new Date(first.getFullYear(), first.getMonth(), 1).getTime(), new Date(now.getFullYear(), now.getMonth() - 11, 1).getTime()))
  const out: ChartPoint[] = []
  for (let d = new Date(startMonth); d <= now; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
    const y = d.getFullYear(), m = d.getMonth()
    const value = paid.filter((o) => { const t = new Date(o.createdAt); return t.getFullYear() === y && t.getMonth() === m }).reduce((s, o) => s + Number(o.subtotal || 0), 0)
    out.push({ label: fmt(d, { month: 'short', year: '2-digit' }), value })
  }
  return out
}
