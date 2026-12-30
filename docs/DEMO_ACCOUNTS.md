# Demo accounts and demo data

When the API runs with `ASPNETCORE_ENVIRONMENT=Development` it seeds demo data on start-up (idempotent: safe to restart, it only adds what is missing).
All demo accounts share one password: **`Demo@Valoir2026!`** (change it with the `Demo:Password` setting).

| Role | Sign in with | What you get |
|------|--------------|--------------|
| Admin (view only) | `admin@demo.valoir` | `/admin`: metrics, boutique approvals, products, orders, users, audit log. Changes are refused, see below |
| Seller | `seller1@demo.valoir` … `seller17@demo.valoir` | `/seller`: each owns an approved boutique with products and ~90 days of orders. `seller1`–`seller4` own the original 4 boutiques; `seller5`–`seller17` own the 13 added ones |
| Buyer | `buyer1@demo.valoir` … `buyer50@demo.valoir` | `/account`: saved address, order history in every status, reviews, followed boutiques, notifications |

## The demo admin is view-only
Its password is public, so the API treats it as read-only. It may sign in, refresh its session, sign out and open anything its role can read (`GET`). Every other request (`POST`, `PUT`, `PATCH`, `DELETE`) is refused before it reaches a controller with `403` and the problem code `demo_read_only`; the dashboard shows a "View-only demo" notice and turns that refusal into a plain sentence.

- The list of view-only emails is `Demo:ReadOnlyEmails` (array) or `VALOIR_DEMO_READONLY_EMAILS` (comma-separated). When neither is set it is `admin@demo.valoir`. Setting the list **replaces** the default, so include `admin@demo.valoir` if you still seed it.
- The frontend's matching list is `VITE_DEMO_READONLY_EMAILS` (only used for the notice; the server is what enforces it).
- Your own administrator account is the SuperAdmin created from `SuperAdmin__Email` / `SuperAdmin__Password` (see `docs/DEPLOYMENT.md`). Never publish those.

The sign-in page shows one-click **Demo accounts** chips in development (or when `VITE_SHOW_DEMO_ACCOUNTS=true`).

## What is seeded
- **17 boutiques** (all fictional) and **~680 products**: the original 120 plus ~560 generated ones with natural titles, descriptions, sizes, colours and prices (`src/Valoir.Infrastructure/Identity/DemoCatalog.json`, produced by `tools/generate_demo_catalog.py`).
- **~230 orders** spread over the last 90 days in every state (paid, processing, shipped, delivered, cancelled), so the seller and admin charts have real shapes.
- **Reviews** on delivered items, **boutique follows**, **saved addresses** and **notifications**.
- Everything is deterministic and idempotent: re-running adds nothing twice.

To start from scratch: drop the database (or `docker compose down -v`), then `dotnet run --project src/Valoir.WebApi -- --migrate` and start the API again.

## Real product photos (optional)
Products ship with local illustrations. To use real photos run, from `frontend/`:

```bash
pip install pillow
PEXELS_API_KEY=your-free-key python3 scripts/fetch_product_photos.py        # PowerShell: $env:PEXELS_API_KEY="your-free-key"; python scripts/fetch_product_photos.py
```
It downloads one photo per product into `frontend/public/images/products/`, writes `CREDITS.md` and `photos.json`, and the storefront starts using them automatically. Your own photos work too: save them as `<product-slug>.jpg` (legacy products: `p001.jpg` …) and run `python3 scripts/fetch_product_photos.py --manifest-only`.

## Optional integrations
| Feature | Configure | Without it |
|---------|-----------|------------|
| Forgot password e-mail | `Email:Smtp:Host` (+ `Port`, `User`, `Password`, `From`) | In Development the message is written to the API log and the sign-in page shows the reset link directly |
| Google sign-in | `Auth:Google:ClientId` | The Google button is hidden |
| Facebook sign-in | `Auth:Facebook:AppId` and `Auth:Facebook:AppSecret` | The Facebook button is hidden |

In `docker-compose` the same settings are `EMAIL_SMTP_*`, `GOOGLE_CLIENT_ID`, `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET` (see `.env.example`).
Administrator accounts can never sign in through Google/Facebook; they always need their password.