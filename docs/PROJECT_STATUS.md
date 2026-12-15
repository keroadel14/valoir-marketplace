# VALOIR Project Status

**Portfolio readiness:** COMPLETE WITH DOCUMENTED LIMITATIONS

## Verified (this release)

- Login (Buyer / Seller / SuperAdmin) via MediatR — **fixed** AuthHandlersMarker assembly registration
- JWT access to `/api/v1/buyer/orders`
- Catalog API `totalCount=120`
- EF migrations including `AddReviewsFollowsNotifications` (idempotent SQL)
- Demo seeder idempotent; order count log uses `pi_demo` prefix
- Unit tests: 24 passed
- Backend build: succeeded

## Known limitations

- Invalid login may surface as HTTP 500 DomainException (not polished 401)
- Stripe payments remain mock/demo mode
- Demo seed only when `Demo:Enabled=true` (off in production appsettings)

## Frontend verification (latest)

- `npm run typecheck`: clean
- `npm test`: 113 tests passing (dashboards, tables, dialogs, buyer journey, boutique pages, category filter, legal/About content, i18n parity)
- `npm run build`: succeeds

## Backend verification

- Verified locally by the project owner: `dotnet build -c Release` 0 warnings / 0 errors, 33 unit tests and 66 integration tests passing. Integration tests skip silently when Docker is not running, so re-run with `VALOIR_REQUIRE_DOCKER=1` to be sure they executed against PostgreSQL.

## Additional known limitations

- Checkout has no card-entry step; orders stay `PendingPayment` until the Stripe webhook runs (see `FRONTEND_BACKEND_GAPS.md` #1)
- Seller profile page is read-only; seller list DTOs lack SKU/stock/buyer name
- Account → Returns is still a placeholder

## Backend risks confirmed by code review (NOT fixed yet; need compiler + integration tests)

Confirmed by reading the code (not by running it):

| Priority | Finding | Where |
|----------|---------|-------|
| ~~P0~~ fixed* | Payment when a hold was already released: the order is now cancelled, no payout/ledger is created, and a full refund is queued via the outbox (a hold released *during* confirmation rolls the event back so Stripe retries into that path) | `StripeWebhookController.OnPaymentSucceededAsync` |
| ~~P0~~ fixed* | New `ExpiredOrderReaper` background worker cancels unpaid orders and releases their stock (per-order transaction + `FOR UPDATE` in the same lock order as the webhook, 2-minute grace for late payments, safe to retry) | `ExpiredOrderReaper.cs` |
| ~~P0~~ fixed* | Checkout: order, vendor orders, items and all holds now commit in one transaction (all-or-nothing); if creating the PaymentIntent fails the order is cancelled and the holds released (the reaper is the safety net) | `BuyerHandlers.cs` |
| ~~P0~~ fixed* | One currency for charging and payouts: `PlatformCurrency.Code` (`usd`, matching the `$` shown in the UI); change it in one place | `PlatformCurrency.cs` |
| P1 | `StripeConnectService` has 6 `NotImplementedException` (live mode unsupported) | Infrastructure |
| P1 | `ShippingAmount` is accepted from the client | `BuyerCommands.cs`, `BuyerHandlers.cs:164` |
| ~~P1~~ fixed* | Payment for a Cancelled order queues exactly one full refund (idempotency key per order) | Webhook |
| P1 | `EmailConfirmed = true` at registration (no email verification) | `AuthHandlers.cs` |

Frontend items 8 and 9 of that review (fake product-create success, swallowed ship failure) are fixed.
| P1 (frontend, fixed) | Product page showed hardcoded sizes/colours and always added the first variant; options now come from the API variants, the exact colour+size SKU is added, `priceOverride` and stock are respected | `ProductPage.tsx` |

\* **Fixed in code; build and tests pass locally.** Run the integration tests with Docker available to execute the new ones against PostgreSQL. New tests: `OrderExpiryAndLatePaymentTests`, `CheckoutAtomicityTests` (integration) and `PlatformCurrencyTests` (unit).

Still open: server-side shipping amount, email verification, Stripe live mode (6 `NotImplementedException`), and a card-entry step in the frontend. Note: `StripeConnectService.CreateRefundAsync` is a mock until live Stripe is implemented, so queued refunds are only simulated in mock mode.

## Frontend redesign (Ivory + Charcoal + Champagne Gold)
- Design system, storefront (home, shop, product), auth, buyer, seller and admin dashboards redesigned; light/dark and EN/AR (RTL) on every page; responsive down to 360px.
- Verified: `npm run typecheck` clean, `npm test` 84 passing, `npm run build` OK (main bundle < 500 kB; admin and seller code-split), plus a real-browser pass over every route (176 page loads in light/dark × EN/AR: 0 JS errors, correct `dir`, no horizontal overflow, also at 390px) and 17 interaction checks.
- See `docs/DESIGN_SYSTEM.md`.
- Fixed on the way: `getProductDisplay` replaced any real product whose slug contained a number with an unrelated curated item (title, description, photo); category filters did nothing; the catalogue showed real trademarks (Hermès, Chanel, Cartier…) with hot-linked photos. Now: only `demo-*` slugs use curated copy, categories filter, all brands are fictional and all images are local.

## Latest additions (need `dotnet build` + `dotnet test` on your machine)
- Backend: password reset, Google/Facebook sign-in (configuration-gated, no new packages), seller stats, buyer loyalty, expanded Development seed (17 boutiques, ~680 products, 50 buyers, ~230 orders over 90 days, reviews, follows). New tests: `AuthExtrasTests` (integration), `LoyaltyRulesTests` (unit). These were written without a compiler (syntax-checked only).
- Frontend: forgot/reset password pages, social buttons, Follow button, loyalty card, rating and best sellers on the seller overview, demo-accounts helper, optional real photos.

