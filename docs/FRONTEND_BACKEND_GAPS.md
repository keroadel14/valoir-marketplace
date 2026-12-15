# Frontend ↔ Backend API Gaps

_Last reviewed against the code in this repository (frontend typecheck, tests and build pass)._

## Integrated (real backend, no demo fallback)

| Area | Endpoints | UI |
|------|-----------|----|
| Auth | `POST /auth/register-buyer`, `register-vendor`, `login`, `refresh`, `logout` | Register / Login / token refresh (Axios interceptor) |
| Catalog | `GET /catalog/products`, `GET /catalog/products/{slug}` | Home, Shop, Product page |
| Buyer addresses | `GET/POST/DELETE /buyer/addresses`, `POST /buyer/addresses/{id}/default` | **Account → Addresses**, Checkout address picker |
| Buyer orders | `POST /buyer/orders`, `GET /buyer/orders`, `GET /buyer/orders/{id}` | Checkout, **My orders**, **Order details** |
| Seller products | `GET/POST /seller/products` | Seller → Products (list + create, real errors shown) |
| Seller orders | `GET /seller/orders`, `POST /seller/orders/{vendorOrderId}/process`, `/ship` | Seller → Orders |
| Seller dashboard | derived from the two list endpoints above | Seller → Overview KPIs (gross volume, active pieces, orders to fulfill, fulfillment rate) |
| Admin | `/admin/metrics`, `boutiques*`, `products*`, `orders`, `users`, `disputes`, `audit-log` | Admin overview, boutiques, products, orders, users, disputes, audit |

## Behaviour that is intentionally NOT faked
- Seller pages no longer fall back to invented products/orders when the API fails; they show the error with a Retry action.
- Creating a product or shipping an order only shows success after the API confirms it.
- The public catalog only falls back to labelled demo fixtures when the API is **unreachable / 5xx** (offline UI development). A reachable API with an empty catalog shows an empty catalog.

## Gaps (backend work needed)

| # | Gap | Impact | Suggested change |
|---|-----|--------|------------------|
| 1 | **No payment confirmation UI.** `POST /buyer/orders` returns `clientSecret`, but the frontend has no Stripe Elements step. Orders stay `PendingPayment` until the Stripe webhook runs. | The buyer → seller demo can't complete from the UI alone | Add `@stripe/stripe-js` + a payment step using `clientSecret` and a publishable key; for demos use the seeded `Paid` orders or `stripe trigger payment_intent.succeeded` |
| 2 | `GET /seller/products` returns no SKU / stock / category | Seller table can't show stock | Add `Sku`, `StockQuantity` (sum of variants) to `SellerProductListItem` |
| 3 | `GET /seller/orders` returns no buyer name / item count / carrier | Seller table shows order #, date, subtotal, status, tracking only | Add buyer display name, item count, carrier to `SellerOrderListItem` |
| 4 | No seller stats endpoint | Dashboard KPIs are computed client-side from up to 500 orders and 1,000 products | Add `GET /seller/stats` (gross volume, commission, to-fulfill, rate) |
| 5 | No boutique profile read/update endpoint | **Seller → Store** is read-only (shows account + boutique id/status from the login response) | `GET/PUT /seller/boutique` |
| 6 | Product list responses carry no `variantId` | Product cards open the product page instead of quick-adding (the product page itself uses real variants: colour/size options, per-variant price and stock) | Include the default variant id in `PublicProductListItemDto` |
| 7 | Catalog filters: categories, brands, rating | Shop filters for these are UI-only / fixture lists | Category/brand entities + query params |
| 8 | Buyer returns/refunds, reviews UI, follow/notifications UI, wishlist server sync | Endpoints exist for some (see `API_OVERVIEW.md`) but no screens | Build screens; **Account → Returns** is still a placeholder |
| 9 | Seller can't mark an order `Delivered` | `MarkDelivered` exists in the domain only | Add endpoint (or carrier webhook) |

| 11 | **Disputes can't be resolved or opened via API.** `Dispute.ResolveApproved/ResolveRejected` exist in the domain but no command/endpoint calls them; buyers/sellers have no endpoint to open one | Admin → Disputes is read-only (labelled as such) | `POST /admin/disputes/{id}/resolve` (approve/reject + note) and `POST /buyer/disputes` |
| 12 | **No returns/refund-request endpoint** | **Account → Returns** is an honest "not available yet" page | Return request entity + buyer/seller/admin endpoints, refund via Stripe |
| 10 | **Wishlist is local only** (`stores/wishlist.ts`, localStorage); the backend has no wishlist endpoint | Lost on another device/browser | Add `GET/POST/DELETE /buyer/wishlist`, then sync on login |

## Redesign notes (UI that depends on missing API data)
- Dashboard KPIs that need data the API does not return (visitors, conversion rate, store rating, loyalty points, revenue time series for admin) are **not shown** rather than faked.
- Buyer **Notifications** use `GET /buyer/notifications`, `POST /buyer/notifications/{id}/read` and `/read-all`.
- **Public boutique page** `/sellers/:slug` uses `GET /catalog/boutiques/{slug}` and `GET /catalog/products?boutiqueSlug=`. The boutique directory `/sellers` is derived from the newest 100 published products (there is no "list boutiques" endpoint); `/brands` redirects to it.
- **Categories**: the API has no categories, so the storefront infers one from the product title (`src/utils/category.ts`). A category filter reads up to 100 products and filters them in the browser. A real `category` on products would replace this.
- **Built on new backend endpoints** (no database migration): `POST /auth/forgot-password` and `/auth/reset-password`, `GET /auth/providers` and `POST /auth/external/{google|facebook}`, `GET /seller/stats` (store rating and best sellers from reviews and paid orders) and `GET /buyer/loyalty` (1 point per 10 spent; Bronze / Silver from 500 / Gold from 2,000). Follow/unfollow state uses the existing `GET /buyer/follows`.
- **Still not built**: visitor counts and conversion rate (they need a page-view table, i.e. an EF Core migration: add an entity, run `dotnet ef migrations add`, then a `POST /catalog/products/{slug}/view` endpoint and aggregate it in `/seller/stats`); a reviews/ratings submission UI; product photo upload (needs file storage plus a `ProductImage` migration; for now photos are static files, see `docs/DEMO_ACCOUNTS.md`).
- Legal pages are complete and state that VALOIR is a demonstration; the Contact page shows an email only when `VITE_CONTACT_EMAIL` is set (see `frontend/.env.example`).

## Demo fallback
When the catalog API is unreachable (network error / 5xx) the UI shows built-in sample products. A **"Demo data" banner** is now displayed on Home, Shop and Product pages in that case, so it can never be mistaken for production data. Demo items cannot be purchased.

## Authorization note
Admin UI requires an Admin/SuperAdmin JWT. Seller routes require the `Vendor` role (and an **Approved** boutique to publish products).
