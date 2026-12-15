import { describe, it, expect } from 'vitest'
import { bucketSales, inRange, inPreviousRange, pctChange, sumPaid } from '@/utils/sellerAnalytics'
import type { SellerOrderItem } from '@/api/seller'

const NOW = new Date('2026-06-15T12:00:00Z')
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000).toISOString()
const order = (status: string, subtotal: number, ago: number): SellerOrderItem => ({
  vendorOrderId: `vo-${status}-${ago}-${subtotal}`, orderId: 'o', orderNumber: 'N', subtotal, status, createdAt: daysAgo(ago), trackingNumber: null,
})

describe('seller analytics', () => {
  const orders = [order('Paid', 100, 1), order('Delivered', 200, 5), order('Paid', 50, 20), order('Pending', 999, 2), order('Paid', 400, 40)]

  it('filters by range and compares with the previous period', () => {
    expect(inRange(orders, '7', NOW)).toHaveLength(3)       // 1d, 5d, 2d(pending)
    expect(inRange(orders, 'all', NOW)).toHaveLength(5)
    expect(inPreviousRange(orders, '30', NOW).map((o) => o.subtotal)).toEqual([400]) // 30–60 days ago
    expect(inPreviousRange(orders, 'all', NOW)).toEqual([])
  })

  it('sums only paid orders', () => {
    expect(sumPaid(inRange(orders, '30', NOW))).toBe(350)
  })

  it('computes percentage change, or null with nothing to compare', () => {
    expect(pctChange(350, 400)).toBeCloseTo(-12.5)
    expect(pctChange(100, 0)).toBeNull()
  })

  it('buckets daily for 7 days and in 3-day steps for 30 days, with zeros for empty buckets', () => {
    const week = bucketSales(orders, '7', NOW)
    expect(week).toHaveLength(7)
    expect(week.reduce((s, p) => s + p.value, 0)).toBe(300)
    expect(bucketSales(orders, '30', NOW)).toHaveLength(10) // 3-day buckets
  })

  it('buckets weekly for 90 days and monthly for all time, without counting unpaid orders', () => {
    const q = bucketSales(orders, '90', NOW)
    expect(q).toHaveLength(13)
    expect(q.reduce((s, p) => s + p.value, 0)).toBe(750)
    const all = bucketSales(orders, 'all', NOW)
    expect(all.reduce((s, p) => s + p.value, 0)).toBe(750)
    expect(bucketSales([order('Pending', 10, 1)], 'all', NOW)).toEqual([])
  })
})
