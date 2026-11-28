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
You can spin up PostgreSQL using Docker:
```bash
docker run --name valoir-postgres \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=valoir_db \
  -p 5432:5432 -d postgres:16
