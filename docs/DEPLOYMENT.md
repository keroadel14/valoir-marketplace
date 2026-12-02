# Deployment & Operations

This document describes how VALOIR is configured, migrated and run outside a developer laptop.

## 1. Run the full stack with Docker

```bash
cp .env.example .env          # fill in every REQUIRED value
docker compose up -d --build  # postgres -> migrate (one-off) -> api
curl http://localhost:5000/health/ready
```

| Service    | Purpose                                                        |
|------------|----------------------------------------------------------------|
| `postgres` | PostgreSQL 16, data in the `postgres-data` volume              |
| `redis`    | Redis 7 for inventory reservations (AOF persistence)          |
| `migrate`  | Runs `dotnet Valoir.WebApi.dll --migrate` once, then exits     |
| `api`      | Starts only after `migrate` exited with code 0                 |

Stop everything with `docker compose down` (add `-v` to also delete the data volumes).

## 2. Database migrations are a separate step

The API **never** applies migrations on startup. With several API instances, startup
migrations race each other; a dedicated job runs exactly once per deployment.

| Where                | Command                                                                 |
|----------------------|-------------------------------------------------------------------------|
| Local (.NET SDK)     | `dotnet run --project src/Valoir.WebApi -- --migrate`                   |
| Local (EF tooling)   | `dotnet ef database update --project src/Valoir.Infrastructure --startup-project src/Valoir.WebApi` |
| Docker Compose       | `docker compose run --rm migrate`                                       |
| Any container host   | `docker run --env-file .env valoir-api:local --migrate`                 |

The migration job also seeds roles and the optional SuperAdmin (idempotent).

If the API starts against a database with pending migrations it stops immediately with a
message listing them, instead of failing later on a missing table.

**Release order:** back up the database → run the migration job against staging → verify →
run it against production → deploy the new API version.

## 3. Health checks

| Endpoint        | Meaning                                                                  |
|-----------------|--------------------------------------------------------------------------|
| `/health`       | Liveness: the process is running. Used by the Docker `HEALTHCHECK`.      |
| `/health/ready` | Readiness: PostgreSQL reachable with no pending migrations, Redis pinged. |

Redis being down reports `Degraded` (HTTP 200) because reservations fall back to PostgreSQL row locks.

## 4. Configuration reference

The API reads standard ASP.NET Core configuration, so `Section__Key` environment variables
override `appsettings.json`. `appsettings.json` contains **no secrets and no placeholders**.

| Setting (env var)                       | Required outside Development | Notes |
|-----------------------------------------|------------------------------|-------|
| `ConnectionStrings__DefaultConnection`  | Yes | Also accepted: `VALOIR_DB_CONNECTION` |
| `Jwt__Key`                              | Yes | ≥ 32 chars. Also accepted: `VALOIR_JWT_KEY` |
| `Jwt__Issuer` / `Jwt__Audience`         | No  | Default `valoir.luxury` |
| `VALOIR_ALLOWED_ORIGINS`                | Yes | Comma-separated frontend origins for CORS |
| `ConnectionStrings__Redis`              | No  | Without it reservations use PostgreSQL only. Also `VALOIR_REDIS` |
| `SuperAdmin__Email` / `SuperAdmin__Password` | No | Give these to the **migration job only**. It creates the account once; an existing account with that email is never promoted |
| `VALOIR_HTTPS_REDIRECT`                 | No  | Default `true` outside Development (308 redirect + HSTS). `false` only where TLS does not exist, like local Compose |
| `VALOIR_HTTPS_PORT`                     | No  | Port used in the HTTPS redirect, default `443` |
| `VALOIR_KNOWN_PROXIES`                  | No  | Comma-separated proxy IPs allowed to send `X-Forwarded-For` / `X-Forwarded-Proto` |
| `VALOIR_KNOWN_NETWORKS`                 | No  | Same, as CIDR ranges, e.g. `10.0.0.0/8` |
| `VALOIR_TRUST_ALL_PROXIES`              | No  | `true` for hosts whose load balancer IPs change (Render, Railway, Fly). Only safe when the container is reachable through that load balancer alone |
| `Stripe__SecretKey` / `Stripe__WebhookSecret` | No | Empty = mock mode, no live payments |
| `ASPNETCORE_ENVIRONMENT`                | —   | `Production` in the image. Demo data + Swagger: Development only |
| `VITE_API_URL` (frontend, build time)   | No  | Default `/api/v1` |
| `VITE_API_PROXY_TARGET` (frontend dev)  | No  | Vite dev proxy target, default `http://localhost:5000` |

### Startup guards (outside Development / Testing)

The API refuses to start, with a `CRITICAL SECURITY CONFIGURATION` message, when:

- the connection string or JWT key is missing;
- either still contains a template value (`CHANGE_ME`, `REPLACE_WITH`, `DEV_ONLY`);
- the JWT key is shorter than 32 characters;
- no CORS origins are configured, or one of them has a wildcard or a path;
- a proxy IP or network is malformed;
- the migration job is given the development SuperAdmin password or a template value.

### Reverse proxy and client IP

Rate limiting and the audit log use the client IP. Behind a proxy that IP only reaches the API
when the proxy is trusted (`VALOIR_KNOWN_PROXIES`, `VALOIR_KNOWN_NETWORKS` or
`VALOIR_TRUST_ALL_PROXIES`). Raw `X-Forwarded-For` headers from untrusted callers are ignored.

### Sessions

Refresh tokens rotate on every use. A refresh token used a second time is treated as stolen and
ends every session of that user. The frontend sends one refresh at a time for this reason.
Suspending a user also ends their sessions and closes their realtime connection on its next reconnect.

## 5. Container image

- Multi-stage build: SDK image compiles, the slim ASP.NET runtime image runs.
- Only `src/` is copied into the build context (`.dockerignore` excludes frontend, tests, docs, `.git`, `.env`).
- Runs as the non-root `app` user shipped with the official .NET 8 images.
- Listens on port `8080` inside the container.

## 6. What CI verifies

`.github/workflows/ci.yml` runs on every push and pull request:

1. **Backend**: restore, build, unit tests, integration tests with Testcontainers (PostgreSQL + Redis).
2. **Frontend**: `npm ci`, typecheck, Vitest, production build.
3. **Docker**: builds the image from a clean checkout, starts postgres → migrate → api, waits for
   `/health/ready`, checks the migration job exited with 0, checks the API runs as non-root, and checks
   that the image refuses to start without configuration.
