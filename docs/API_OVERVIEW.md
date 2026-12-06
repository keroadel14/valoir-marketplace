# VALOIR API Overview (v1)

Base path: `/api/v1`

## Auth
- POST `/auth/register-buyer`
- POST `/auth/register-vendor`
- POST `/auth/login`
- POST `/auth/refresh`
- POST `/auth/logout`

## Catalog (anonymous)
- GET `/catalog/products`
- GET `/catalog/products/{slug}`
- GET `/catalog/boutiques/{slug}`
- GET `/catalog/products/{productId}/reviews`

## Buyer (Authorize)
- CRUD `/buyer/addresses`
- GET/POST `/buyer/orders`
- POST `/buyer/reviews`
- GET/POST/DELETE `/buyer/follows…`
- GET/POST `/buyer/notifications…`

## Seller (Vendor+)
- GET/POST `/seller/products`
- GET `/seller/orders`
- GET `/seller/orders/{vendorOrderId}`
- POST `/seller/orders/{id}/process`
- POST `/seller/orders/{id}/ship`

## Admin (Admin+)
- GET `/admin/metrics`
- Boutiques approve/suspend…
- Products feature/unlist…
- Orders, users, audit, disputes

## Webhooks
- POST `/webhooks/stripe`

## Response shapes the frontend relies on

`GET /seller/products` → `{ items: [{ id, title, slug, basePrice, status, isFeatured, createdAt }], page, pageSize, totalCount }`
(`status`: `Draft | PendingReview | Published | Unlisted | Rejected`; page size capped at 100)

`GET /seller/orders` → `{ items: [{ vendorOrderId, orderId, orderNumber, subtotal, status, createdAt, trackingNumber }], page, pageSize, totalCount }`
(`status`: `Pending | Paid | Processing | Shipped | Delivered | Cancelled | Refunded`; page size capped at 50).
Order actions take the **`vendorOrderId`**, not the `orderId`: `POST /seller/orders/{vendorOrderId}/process` (Paid → Processing) and `/ship` (Paid or Processing → Shipped, body `{ trackingNumber, carrier }`).

`GET /buyer/orders` → `{ items: [{ id, orderNumber, totalAmount, status, createdAt, paidAt }], page, pageSize, totalCount }`
`GET /buyer/orders/{id}` → order with `vendorOrders[]` (each with `items[]`, `trackingNumber`, `carrier`).
`POST /buyer/orders` body `{ shippingAddressId?, lines: [{ variantId, quantity }], shippingAmount }` → `{ orderId, orderNumber, totalAmount, paymentIntentId, clientSecret, expiresAt }`.
The order starts as `PendingPayment` with stock held for 10 minutes.

