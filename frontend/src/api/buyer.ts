import { api } from './client'

export interface Address {
  id: string
  label: string
  fullName: string
  phone: string
  line1: string
  line2?: string
  city: string
  stateOrRegion?: string
  postalCode: string
  countryCode: string
  isDefault: boolean
}

export interface CreateOrderPayload {
  shippingAddressId?: string
  lines: { variantId: string; quantity: number }[]
  shippingAmount: number
}

export interface CreateOrderResult {
  orderId: string
  orderNumber: string
  totalAmount: number
  paymentIntentId?: string
  clientSecret?: string
  expiresAt?: string
}

export interface BuyerOrderListItem {
  id: string
  orderNumber: string
  totalAmount: number
  status: string
  createdAt: string
  paidAt?: string | null
}

export interface BuyerOrdersResult {
  items: BuyerOrderListItem[]
  page: number
  pageSize: number
  totalCount: number
}

export interface BuyerOrderItem {
  id: string
  variantId: string
  quantity: number
  unitPrice: number
  productTitle: string
  sku?: string | null
}

export interface BuyerVendorOrder {
  id: string
  boutiqueId: string
  subtotal: number
  status: string
  trackingNumber?: string | null
  carrier?: string | null
  items: BuyerOrderItem[]
}

export interface BuyerOrderDetail {
  id: string
  orderNumber: string
  totalAmount: number
  shippingAmount: number
  status: string
  paymentIntentId?: string | null
  createdAt: string
  paidAt?: string | null
  expiresAt?: string | null
  vendorOrders: BuyerVendorOrder[]
}

/** GET /buyer/loyalty — 1 point per 10 spent on paid orders. */
export interface LoyaltyDto {
  points: number
  tier: 'Bronze' | 'Silver' | 'Gold'
  totalSpent: number
  nextTier: string | null
  nextTierAt: number | null
}

export const buyerApi = {
  loyalty: () => api.get<LoyaltyDto>('/buyer/loyalty').then((r) => r.data),
  listAddresses: () => api.get<Address[]>('/buyer/addresses').then((r) => r.data),
  createAddress: (body: Omit<Address, 'id'>) =>
    api.post<{ id: string }>('/buyer/addresses', body).then((r) => r.data),
  deleteAddress: (id: string) => api.delete(`/buyer/addresses/${id}`),
  setDefaultAddress: (id: string) => api.post(`/buyer/addresses/${id}/default`),
  listOrders: (params?: { status?: string; page?: number }) =>
    api.get<BuyerOrdersResult>('/buyer/orders', { params }).then((r) => r.data),
  getOrder: (id: string) => api.get<BuyerOrderDetail>(`/buyer/orders/${id}`).then((r) => r.data),
  createOrder: (body: CreateOrderPayload) =>
    api.post<CreateOrderResult>('/buyer/orders', body).then((r) => r.data),
}
