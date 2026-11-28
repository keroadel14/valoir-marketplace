# VALOIR — Luxury Multi-Vendor Marketplace

<p align="center">
  <img src="https://img.shields.io/badge/.NET_8-512BD4?style=for-the-badge&logo=dotnet&logoColor=white" alt=".NET 8" />
  <img src="https://img.shields.io/badge/React_18-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React 18" />
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/Redis-DC382D?style=for-the-badge&logo=redis&logoColor=white" alt="Redis" />
  <img src="https://img.shields.io/badge/Clean_Architecture-CQRS-success?style=for-the-badge" alt="Clean Architecture" />
</p>

---

## 💎 Overview

**VALOIR** is an enterprise-grade, bilingual (**English / Arabic with full RTL**) luxury multi-vendor e-commerce platform designed for curated independent maisons, haute couture ateliers, and artisanal jewelry houses.

Built following strict **Domain-Driven Design (DDD)** and **Clean Architecture** principles in **.NET 8 (C#)**, combined with a high-performance **React 18 + Vite + TypeScript** storefront.

---

## 🏛️ System Architecture

                ┌──────────────────────────────────────────┐
                │          React 18 + TypeScript           │
                │   (Zustand · TanStack Query · Tailwind)  │
                └─────────────────────┬────────────────────┘
                                      │ HTTP / SignalR
                                      ▼
┌────────────────────────────────────────────────────────────────────────────────────────┐ │ Valoir WebApi Layer │ │ (JWT Auth · Global Exception Handling · Rate Limiting) │ └─────────────────────────────────────────┬──────────────────────────────────────────────┘ │ ▼ ┌────────────────────────────────────────────────────────────────────────────────────────┐ │ Application Layer (CQRS) │ │ (MediatR Handlers · FluentValidation Pipelines · Domain Events) │ └───────────────────┬─────────────────────────────────────────────────┬──────────────────┘ │ │ ▼ ▼ ┌────────────────────────────────────────┐ ┌───────────────────────────────────────┐ │ Domain Layer │ │ Infrastructure Layer │ │ (Entities · Value Objects · Invariants│ │ (EF Core 8 · PostgreSQL · Redis Cache│ │ VendorOrder Splitting · State Machines │ Transactional Outbox · SignalR Hubs)│ └────────────────────────────────────────┘ └───────────────────────────────────────┘

---

## ✨ Key Engineering Highlights

### 1. Clean Architecture & CQRS
- **Separation of Concerns**: Strict boundary enforcement between `Domain`, `Application`, `Infrastructure`, and `WebApi`.
- **Command & Query Segregation**: Implemented via **MediatR** with automated `ValidationBehavior` via **FluentValidation** before reaching handlers.

### 2. Multi-Vendor Order Splitting & Escrow Logic
- Single checkout session transparently splits into independent `VendorOrder` records per boutique.
- Commission rate snapshotting (default 12%) locked at purchase time.
- Integrated inventory hold window (10-minute temporary lease) preventing double-booking during checkout.

### 3. Transactional Outbox Pattern
- Guarantees at-least-once delivery for domain events (e.g., order created, vendor notified, payout ready).
- Background worker utilizing PostgreSQL `FOR UPDATE SKIP LOCKED` and lease-token fencing to ensure zero race conditions across multi-instance deployments.

### 4. Real-time Communication
- **SignalR Hubs** provide instant push notifications to buyers and vendors upon order status changes and boutique approvals.

### 5. Resilient Frontend Architecture
- **Type Safety**: End-to-end typed API clients and data models.
- **Server State & Caching**: **TanStack Query** for optimistic updates, background refetching, and stale-time caching.
- **Client State**: **Zustand** stores for lightning-fast cart persistence and auth sessions.
- **Fault-Tolerant UI**: Global React **Error Boundary** intercepting runtime exceptions gracefully.
- **Bilingual & Luxury UX**: Complete EN/AR support with dynamic font pairing and Dark/Light high-contrast luxury themes.

---

## 🛠️ Technology Matrix

| Layer | Technologies & Libraries |
| :--- | :--- |
| **Backend** | .NET 8, C#, ASP.NET Core WebApi, EF Core 8, MediatR, FluentValidation |
| **Data & Cache** | PostgreSQL 16, Redis, EF Core Migrations |
| **Security & Auth** | ASP.NET Core Identity, JWT Bearer Tokens with Refresh Rotation, RBAC |
| **Async & Realtime** | SignalR, Transactional Outbox Background Service |
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons, clsx |
| **State Management** | Zustand (Cart & Auth), TanStack Query v5 (Server Cache) |
| **Testing** | xUnit, FluentAssertions, Moq, Testcontainers (PostgreSQL integration tests) |

---

## 🚀 Quick Start

### Prerequisites
- [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0)
- [Node.js 18+](https://nodejs.org/)
- [PostgreSQL 16](https://www.postgresql.org/)

### 1. Backend Setup
```bash
# Clone the repository
git clone https://github.com/keroadel14/valoir-marketplace.git
cd valoir-marketplace/src/Valoir.WebApi

# Update Database Migrations
dotnet ef database update --project ../Valoir.Infrastructure --startup-project .

# Run WebApi
dotnet run
