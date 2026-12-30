# VALOIR — Luxury Multi-Vendor Marketplace

<p align="center">
  <a href="https://valoir-marketplace.vercel.app"><b>🌐 Live Demo</b></a> ·
  <a href="https://valoir-marketplace-production.up.railway.app/health/ready">API Health</a> ·
  <a href="docs/DEMO_GUIDE.md">Demo Guide</a> ·
  <a href="docs/API_OVERVIEW.md">API Docs</a>
</p>

<p align="center">
  <a href="https://github.com/keroadel14/valoir-marketplace/actions/workflows/ci.yml">
    <img src="https://github.com/keroadel14/valoir-marketplace/actions/workflows/ci.yml/badge.svg" alt="CI Status" />
  </a>
  <img src="https://img.shields.io/badge/.NET_8-512BD4?style=flat&logo=dotnet&logoColor=white" alt=".NET 8" />
  <img src="https://img.shields.io/badge/React_18-61DAFB?style=flat&logo=react&logoColor=black" alt="React 18" />
  <img src="https://img.shields.io/badge/TypeScript_5-3178C6?style=flat&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/PostgreSQL_16-4169E1?style=flat&logo=postgresql&logoColor=white" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=flat&logo=tailwind-css&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Clean_Architecture-CQRS-blue" alt="Clean Architecture + CQRS" />
</p>

**VALOIR** is a bilingual (**English / Arabic with full RTL**) luxury multi-vendor marketplace, built as a full-stack portfolio project. It pairs a domain-centric **.NET 8** backend (Clean Architecture + CQRS) with a **React 18 + Vite + TypeScript** storefront and three role-based workspaces: buyer, seller and admin.

It models real marketplace problems: independent boutique onboarding, splitting one checkout across several vendors, commission retention, inventory reservations and reliable event dispatch through a transactional outbox.

---

## 🌐 Live Demo

| | URL |
|---|---|
| Storefront | https://valoir-marketplace.vercel.app |
| API | https://valoir-marketplace-production.up.railway.app/api/v1 |
| Health check | https://valoir-marketplace-production.up.railway.app/health/ready |

The live catalog has **17 boutiques and 560+ products** with real product photos, plus seeded orders, reviews, follows and notifications.

### Demo accounts

All demo accounts share the password **`Demo@Valoir2026!`**

| Role | Email | Where to go |
|------|-------|-------------|
| Admin (view only) | `admin@demo.valoir` | `/admin` — metrics, boutique approvals, products, orders, users, audit log. The API refuses every change from this account |
| Seller | `seller1@demo.valoir` … `seller17@demo.valoir` | `/seller` — own boutique, products, orders, earnings |
| Buyer | `buyer1@demo.valoir` … `buyer50@demo.valoir` | `/account` — orders, addresses, reviews, followed boutiques |

> This is a demo environment with fictional data. Payments run in test mode only.
> The demo admin can open every admin screen, but the server turns down any change it tries (approve, suspend, unlist, refund) with `403 demo_read_only`, so the published password cannot be used to damage the live site.

---

## ✨ Features

**Storefront**
- Product catalog with search, category and boutique filters, sorting and pagination
- Boutique directory and boutique pages
- Cart that spans several boutiques, checkout and order history
- English / Arabic with instant RTL switching, light / dark theme

**Seller workspace**
- Boutique profile, product management, vendor orders and earnings dashboard

**Admin workspace**
- Platform metrics, boutique approval flow, product moderation, user management and audit log

**Platform**
- JWT authentication with refresh tokens and role-based authorization
- Real-time notifications over SignalR
- Rate limiting, global exception handling, health checks

---

## 🏛️ Architecture

```
┌──────────────────────────────────────────────────────────────┐
│                 React 18 SPA (Vite + TypeScript)             │
│          Tailwind CSS · Zustand · TanStack Query             │
└──────────────────────────────┬───────────────────────────────┘
                               │ HTTP / WebSocket (SignalR)
                               ▼
┌──────────────────────────────────────────────────────────────┐
│                      Valoir.WebApi                           │
│      JWT Auth · Rate Limiting · Global Exception Handling    │
└──────────────────────────────┬───────────────────────────────┘
                               │ Commands & Queries (MediatR)
                               ▼
┌──────────────────────────────────────────────────────────────┐
│                    Valoir.Application                        │
│      MediatR Handlers · FluentValidation · Domain Events     │
└───────────────┬──────────────────────────────┬───────────────┘
                ▼                              ▼
┌──────────────────────────────┐ ┌─────────────────────────────┐
│        Valoir.Domain         │ │    Valoir.Infrastructure    │
│ Entities · Aggregates        │ │ EF Core 8 · PostgreSQL 16   │
│ Order Splitting · Invariants │ │ Outbox Worker · SignalR     │
│ State Machines               │ │ Identity · Redis (optional) │
└──────────────────────────────┘ └─────────────────────────────┘
```

### Deployment

```
Browser ──► Vercel (React SPA) ──► Railway (.NET 8 API, Docker) ──► Neon (PostgreSQL)
```

---

## ⚙️ Technical Highlights

### Multi-vendor order splitting & commission settlement
- One customer checkout is split into a `VendorOrder` aggregate per boutique.
- The platform commission rate (default 12%) is snapshotted at purchase time.
- Vendor earnings move from `Pending` to `Settled` only after delivery is confirmed.

### Transactional outbox
- Domain events (order placed, vendor notified) are stored in the same database transaction as the state change.
- The background worker claims messages with PostgreSQL `FOR UPDATE SKIP LOCKED` plus idempotency constraints, so several API instances can run safely.

### Inventory & order lifecycle
- Stock reservations use Redis when available and fall back to PostgreSQL row locks.
- Unpaid orders expire automatically and release their reserved stock.

### Resilient, type-safe frontend
- **Zustand** for cart and session, **TanStack Query** for cached server state.
- A global error boundary prevents white-screen crashes.
- Latin and Arabic font pairing with full RTL layouts.

---

## 🧰 Tech Stack

| Layer | Technologies |
|-------|--------------|
| Backend | .NET 8, ASP.NET Core Web API, EF Core 8, MediatR, FluentValidation, ASP.NET Identity, JWT, SignalR |
| Database | PostgreSQL 16 (Neon in production), Redis (optional) |
| Frontend | React 18, TypeScript 5, Vite, Tailwind CSS, Zustand, TanStack Query, Axios |
| Testing | xUnit, Testcontainers, Vitest, Testing Library |
| DevOps | Docker, Docker Compose, GitHub Actions, Vercel, Railway |

---

## 📁 Project Structure

```
valoir-marketplace/
├── src/
│   ├── Valoir.Domain/          # Entities, aggregates, business rules
│   ├── Valoir.Application/     # CQRS commands, queries, handlers, validators
│   ├── Valoir.Infrastructure/  # EF Core, Identity, outbox, seeders, Redis
│   └── Valoir.WebApi/          # Controllers, SignalR hub, Program.cs
├── tests/
│   ├── Valoir.UnitTests/
│   └── Valoir.IntegrationTests/   # Testcontainers + PostgreSQL
├── frontend/                   # React + Vite storefront and dashboards
├── docs/                       # Guides, API overview, deployment notes
├── Dockerfile
└── docker-compose.yml
```

---

## 🚀 Run Locally

### Prerequisites
- [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0)
- [Node.js 18+](https://nodejs.org/)
- [PostgreSQL 16](https://www.postgresql.org/) or Docker

### 1. Start PostgreSQL
Development settings expect database `valoir`, user `valoir`, password `valoir`:
```bash
docker run --name valoir-postgres \
  -e POSTGRES_USER=valoir \
  -e POSTGRES_PASSWORD=valoir \
  -e POSTGRES_DB=valoir \
  -p 5432:5432 -d postgres:16
```
Redis is optional: without it, inventory reservations use PostgreSQL row locks.

### 2. Migrate and run the API
The API never migrates on startup, so apply migrations first (this also creates roles and the Super Admin):
```bash
dotnet restore Valoir.sln
dotnet run --project src/Valoir.WebApi -- --migrate
dotnet run --project src/Valoir.WebApi --launch-profile http   # http://localhost:5240, Swagger at /swagger
```
In **Development**, demo data (17 boutiques, ~680 products, buyers, orders, reviews) is seeded automatically. See [`docs/DEMO_ACCOUNTS.md`](docs/DEMO_ACCOUNTS.md).

### 3. Run the frontend
```bash
cd frontend
echo "VITE_API_PROXY_TARGET=http://localhost:5240" > .env.local
npm ci
npm run dev        # http://localhost:5173
```

### Or run everything with Docker
```bash
cp .env.example .env            # fill in POSTGRES_PASSWORD, JWT_KEY, VALOIR_ALLOWED_ORIGINS
docker compose up -d --build    # postgres + redis + migrate job + API on http://localhost:5000
```
Demo data is not seeded in this mode (only when `ASPNETCORE_ENVIRONMENT=Development`).

---

## ☁️ Production Deployment

| Part | Host | Key settings |
|------|------|--------------|
| Database | Neon (PostgreSQL) | Direct (non-pooled) connection, migrations applied with `--migrate` |
| API | Railway (Dockerfile, port 8080) | `ConnectionStrings__DefaultConnection`, `Jwt__Key`, `VALOIR_ALLOWED_ORIGINS`, `App__FrontendUrl`, `VALOIR_TRUST_ALL_PROXIES=true` |
| Frontend | Vercel | `VITE_API_URL=https://<api-host>/api/v1` |

Full notes: [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

---

## ✅ Quality Checks

| Check | Command |
|-------|---------|
| Backend build | `dotnet build Valoir.sln -c Release` |
| Unit tests | `dotnet test tests/Valoir.UnitTests` |
| Integration tests (needs Docker) | `dotnet test tests/Valoir.IntegrationTests` |
| Frontend typecheck | `cd frontend && npm run typecheck` |
| Frontend tests | `cd frontend && npm test` |
| Frontend build | `cd frontend && npm run build` |

All of these run in CI on every push ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)), together with a Docker image build and migration smoke test.

---

## 📚 Documentation

| Doc | Contents |
|-----|----------|
| [`docs/DEMO_ACCOUNTS.md`](docs/DEMO_ACCOUNTS.md) | Demo logins, seeded data, optional integrations |
| [`docs/DEMO_GUIDE.md`](docs/DEMO_GUIDE.md) | Step-by-step demo walkthrough |
| [`docs/API_OVERVIEW.md`](docs/API_OVERVIEW.md) | Endpoints and response shapes |
| [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) | Configuration, migrations, health checks |
| [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md) | UI tokens and components |
| [`docs/PROJECT_STATUS.md`](docs/PROJECT_STATUS.md) | Verification status and known limitations |

Development reports from earlier phases are kept in [`docs/archive/`](docs/archive/).

---

## ⚠️ Known Limitations
- **Payments are test-mode only.** Checkout creates the order and a payment intent, but there is no card-entry step yet.
- The seller profile page is read-only.
- The seller product list does not show SKU / stock yet.

---

## 👤 Author

**Keroles Adel Aziz** — Full-Stack Developer (.NET & React)

- GitHub: [@keroadel14](https://github.com/keroadel14)
- Email: akero8064@gmail.com