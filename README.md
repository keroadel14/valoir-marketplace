# VALOIR — Luxury Multi-Vendor Marketplace

<p align="center">
  <a href="https://github.com/keroadel14/valoir-marketplace/actions/workflows/ci.yml">
    <img src="https://github.com/keroadel14/valoir-marketplace/actions/workflows/ci.yml/badge.svg" alt="CI Status" />
  </a>
  <img src="https://img.shields.io/badge/.NET_8-512BD4?style=flat&logo=dotnet&logoColor=white" alt=".NET 8" />
  <img src="https://img.shields.io/badge/React_18-61DAFB?style=flat&logo=react&logoColor=black" alt="React 18" />
  <img src="https://img.shields.io/badge/TypeScript_5-3178C6?style=flat&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/PostgreSQL_16-4169E1?style=flat&logo=postgresql&logoColor=white" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=flat&logo=tailwind-css&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Architecture-Clean_Architecture_%26_CQRS-blue" alt="Architecture" />
</p>

---

## 💎 Project Overview

**VALOIR** is a production-style, bilingual (**English / Arabic with full RTL**) luxury multi-vendor marketplace built as an advanced portfolio demonstration. It showcases clean software engineering practices by combining a domain-centric **.NET 8** backend with a high-performance **React 18 + Vite + TypeScript** storefront.

The core objective of the project is to model real-world marketplace complexities: independent atelier onboarding, cart order splitting across vendors, commission retention, and outbox event dispatching.

---

## 🏛️ Architecture & System Design

The backend strictly follows **Clean Architecture** principles and the **CQRS** pattern:

┌────────────────────────────────────────────────────────────────────────┐ │ React 18 SPA (Vite + TS) │ │ Tailwind CSS · Zustand · TanStack Query │ └───────────────────────────────────┬────────────────────────────────────┘ │ HTTP / WebSocket (SignalR) ▼ ┌────────────────────────────────────────────────────────────────────────┐ │ Valoir.WebApi Layer │ │ JWT Authentication · Rate Limiting · Global Exception │ └───────────────────────────────────┬────────────────────────────────────┘ │ Commands & Queries ▼ ┌────────────────────────────────────────────────────────────────────────┐ │ Valoir.Application Layer │ │ MediatR Handlers · FluentValidation · Domain Event Dispatch │ └───────────────────┬────────────────────────────────┬───────────────────┘ │ │ ▼ ▼ ┌──────────────────────────────────────┐ ┌──────────────────────────────┐ │ Valoir.Domain Layer │ │ Valoir.Infrastructure Layer │ │ Entities · Aggregates · Invariants │ │ EF Core 8 · PostgreSQL 16 │ │ Order Splitting · State Machines │ │ Outbox Worker · SignalR Hubs│ └──────────────────────────────────────┘ └──────────────────────────────┘

---

## ⚙️ Core Technical Capabilities

### 1. Multi-Vendor Order Splitting & Commission Settlement
- **Internal Split Logic**: Single customer checkout automatically splits into individual `VendorOrder` aggregates per boutique.
- **Commission Snapshotting**: Platform commission rate (default 12%) is locked at purchase time.
- **Internal Payout Workflow**: Vendor earnings transition from `Pending` to `Settled` upon delivery verification, preventing unfulfilled payout releases.

### 2. Transactional Outbox Worker
- **Reliable Dispatching**: Domain events (order placed, vendor notified) are persisted within the same database transaction as the business state change.
- **Concurrency Control**: Background worker utilizes PostgreSQL `FOR UPDATE SKIP LOCKED` combined with idempotency constraints, mitigating race conditions across multiple worker instances.

### 3. Type-Safe Resilient Frontend
- **State Management**: **Zustand** for client-side persistence (cart & auth session) alongside **TanStack Query** for cached server-state synchronization.
- **Application Resilience**: Global React **Error Boundary** prevents white-screen crashes and provides safe state recovery.
- **Bilingual Luxury UX**: Dynamic font pairing for Latin and Arabic typography with instant RTL switching.

---

## 🚀 Complete Quick Start Guide

### Prerequisites
- [.NET 8.0 SDK](https://dotnet.microsoft.com/download/dotnet/8.0)
- [Node.js 18+ & npm](https://nodejs.org/)
- [PostgreSQL 16](https://www.postgresql.org/) (or Docker)

---

### Step 1: Database Setup
Local development (`appsettings.Development.json`) expects database `valoir`, user `valoir`, password `valoir`:
```bash
docker run --name valoir-postgres \
  -e POSTGRES_USER=valoir \
  -e POSTGRES_PASSWORD=valoir \
  -e POSTGRES_DB=valoir \
  -p 5432:5432 -d postgres:16
```
Redis is optional locally: without `ConnectionStrings:Redis` inventory reservations fall back to PostgreSQL row locks.

### Step 2: Migrate, then run the API
The API never migrates on startup, so apply migrations first (this also creates roles and the Super Admin):
```bash
dotnet restore Valoir.sln
dotnet run --project src/Valoir.WebApi -- --migrate
dotnet run --project src/Valoir.WebApi --launch-profile http   # http://localhost:5240, Swagger at /swagger
```
In **Development**, demo data (sellers, buyers, 120 products, sample orders) is seeded automatically. See [`docs/DEMO_GUIDE.md`](docs/DEMO_GUIDE.md) for accounts and a walkthrough.

### Step 3: Run the frontend
```bash
cd frontend
echo "VITE_API_PROXY_TARGET=http://localhost:5240" > .env.local   # point the dev proxy at the API
npm ci
npm run dev        # http://localhost:5173
```

### Everything in Docker instead
```bash
cp .env.example .env     # fill in POSTGRES_PASSWORD, JWT_KEY, VALOIR_ALLOWED_ORIGINS
docker compose up -d --build   # postgres + redis + migrate job + API on http://localhost:5000
```
Demo data is **not** seeded in this mode (it only runs when `ASPNETCORE_ENVIRONMENT=Development`).

---

## ✅ Quality Checks

| Check | Command |
|-------|---------|
| Backend build | `dotnet build Valoir.sln -c Release` |
| Backend unit tests | `dotnet test tests/Valoir.UnitTests` |
| Backend integration tests (needs Docker, uses Testcontainers) | `dotnet test tests/Valoir.IntegrationTests` |
| Frontend typecheck | `cd frontend && npm run typecheck` |
| Frontend tests (Vitest) | `cd frontend && npm test` |
| Frontend production build | `cd frontend && npm run build` |

The same steps run in CI (`.github/workflows/ci.yml`).

---

## 📚 Documentation

| Doc | What's in it |
|-----|--------------|
| [`docs/DEMO_ACCOUNTS.md`](docs/DEMO_ACCOUNTS.md) | Demo logins (admin, 17 sellers, 50 buyers), what the seed creates, optional real photos, e-mail and Google/Facebook setup |
| [`docs/DEMO_GUIDE.md`](docs/DEMO_GUIDE.md) | Demo accounts, seeded data, and a step-by-step presentation script |
| [`docs/API_OVERVIEW.md`](docs/API_OVERVIEW.md) | Endpoint list and key response shapes |
| [`docs/FRONTEND_BACKEND_GAPS.md`](docs/FRONTEND_BACKEND_GAPS.md) | What the UI uses from the API today, and what is still missing |
| [`docs/PROJECT_STATUS.md`](docs/PROJECT_STATUS.md) | Current verification status and known limitations |
| [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) | Production deployment notes |

## ⚠️ Known Limitations
- **Payments are mock/test only.** Checkout creates the order and a PaymentIntent, but the frontend has no card-entry step yet; orders move to *Paid* when the Stripe webhook fires (or use the seeded demo orders).
- The seller profile page is read-only (no profile-update endpoint yet).
- Seller product list does not return SKU/stock (not in the list DTO yet).
