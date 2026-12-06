import { describe, it, expect } from 'vitest'
import { computeSellerStats } from '@/api/seller'

describe('computeSellerStats', () => {
  it('returns zeros and a null fulfillment rate when there is no data', () => {
    expect(computeSellerStats([], [])).toEqual({
      grossVolume: 0,
      paidOrders: 0,
      publishedProducts: 0,
      totalProducts: 0,
      toFulfill: 0,
      fulfillmentRate: null,
    })
  })

  it('only counts paid-and-later orders in gross volume', () => {
    const stats = computeSellerStats(
      [],
      [
        { status: 'Pending', subtotal: 999 }, // not paid yet
        { status: 'Cancelled', subtotal: 500 },
        { status: 'Refunded', subtotal: 400 },
        { status: 'Paid', subtotal: 100 },
        { status: 'Processing', subtotal: 200 },
        { status: 'Shipped', subtotal: 300 },
        { status: 'Delivered', subtotal: 400 },
      ],
    )
    expect(stats.grossVolume).toBe(1000)
    expect(stats.paidOrders).toBe(4)
  })

  it('counts orders waiting for the seller (Paid or Processing)', () => {
    const stats = computeSellerStats(
      [],
      [
        { status: 'Paid', subtotal: 1 },
        { status: 'Processing', subtotal: 1 },
        { status: 'Shipped', subtotal: 1 },
      ],
    )
    expect(stats.toFulfill).toBe(2)
  })

  it('computes fulfillment rate as shipped+delivered over paid orders, rounded to 1 decimal', () => {
    const stats = computeSellerStats(
      [],
      [
        { status: 'Delivered', subtotal: 1 },
        { status: 'Shipped', subtotal: 1 },
        { status: 'Paid', subtotal: 1 },
      ],
    )
    expect(stats.fulfillmentRate).toBe(66.7)
  })

  it('counts only Published products as active pieces', () => {
    const stats = computeSellerStats(
      [{ status: 'Published' }, { status: 'Draft' }, { status: 'Rejected' }, { status: 'Published' }],
      [],
    )
    expect(stats.publishedProducts).toBe(2)
    expect(stats.totalProducts).toBe(4)
  })

  it('tolerates a missing subtotal without producing NaN', () => {
    const stats = computeSellerStats([], [{ status: 'Paid', subtotal: undefined as unknown as number }])
    expect(stats.grossVolume).toBe(0)
  })
})
