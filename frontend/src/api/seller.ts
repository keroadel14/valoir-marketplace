import { api } from './client'

/** Mirrors Valoir.Application.Seller DTOs (see SellerProductCommands.cs / SellerOrderHandlers.cs). */
export interface SellerProductItem {
  id: string
  title: string
  slug: string
  basePrice: number
  status: string // Draft | PendingReview | Published | Unlisted | Rejected
  isFeatured: boolean
  createdAt: string
}

export interface SellerOrderItem {
  vendorOrderId: string
  orderId: string
  orderNumber: string
  subtotal: number
  status: string // Pending | Paid | Processing | Shipped | Delivered | Cancelled | Refunded
  createdAt: string
  trackingNumber?: string | null
}

export interface SellerPaged<T> {
  items: T[]
  page: number
  pageSize: number
  totalCount: number
}

export interface CreateSellerProductPayload {
  title: string
  slug: string
  basePrice: number
  description?: string
  sku: string
  stockQuantity: number
  colorName?: string
  size?: string
  publish: boolean
}

export interface SellerStats {
  /** Sum of vendor-order subtotals that were actually paid (Paid → Delivered). */
  grossVolume: number
  /** Number of orders counted in grossVolume. */
  paidOrders: number
  publishedProducts: number
  totalProducts: number
  /** Orders waiting for the seller: Paid or Processing. */
  toFulfill: number
  /** Shipped or Delivered, as a % of paid orders. null when there are no paid orders. */
  fulfillmentRate: number | null
}

const PAID_STATUSES = ['Paid', 'Processing', 'Shipped', 'Delivered']
const PAGE_SIZE = 50 // backend clamps seller order pages to 50, products to 100
const MAX_PAGES = 10

async function fetchAll<T>(
  url: string,
  pageSize: number,
): Promise<{ items: T[]; totalCount: number; truncated: boolean }> {
  const items: T[] = []
  let totalCount = 0
  for (let page = 1; page <= MAX_PAGES; page++) {
    const { data } = await api.get<SellerPaged<T>>(url, { params: { page, pageSize } })
    items.push(...data.items)
    totalCount = data.totalCount
    if (items.length >= totalCount || data.items.length === 0) break
  }
  return { items, totalCount, truncated: items.length < totalCount }
}

/** GET /seller/stats — computed from reviews and paid orders. */
export interface SellerStatsDto {
  averageRating: number | null
  reviewCount: number
  topProducts: { productId: string; title: string; slug: string; unitsSold: number; revenue: number }[]
}

export const sellerApi = {
  stats: () => api.get<SellerStatsDto>('/seller/stats').then((r) => r.data),
  listProducts: () => fetchAll<SellerProductItem>('/seller/products', 100),
  listOrders: () => fetchAll<SellerOrderItem>('/seller/orders', PAGE_SIZE),
  createProduct: (body: CreateSellerProductPayload) =>
    api.post<{ id: string }>('/seller/products', body).then((r) => r.data),
  processOrder: (vendorOrderId: string) => api.post(`/seller/orders/${vendorOrderId}/process`),
  shipOrder: (vendorOrderId: string, trackingNumber: string, carrier: string) =>
    api.post(`/seller/orders/${vendorOrderId}/ship`, { trackingNumber, carrier }),
}

/** Pure function: every number on the seller dashboard comes from here. */
export function computeSellerStats(
  products: Pick<SellerProductItem, 'status'>[],
  orders: Pick<SellerOrderItem, 'status' | 'subtotal'>[],
): SellerStats {
  const paid = orders.filter((o) => PAID_STATUSES.includes(o.status))
  const fulfilled = paid.filter((o) => o.status === 'Shipped' || o.status === 'Delivered')
  return {
    grossVolume: paid.reduce((sum, o) => sum + Number(o.subtotal || 0), 0),
    paidOrders: paid.length,
    publishedProducts: products.filter((p) => p.status === 'Published').length,
    totalProducts: products.length,
    toFulfill: orders.filter((o) => o.status === 'Paid' || o.status === 'Processing').length,
    fulfillmentRate: paid.length === 0 ? null : Math.round((fulfilled.length / paid.length) * 1000) / 10,
  }
}
