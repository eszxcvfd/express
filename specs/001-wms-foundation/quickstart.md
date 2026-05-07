# Quickstart: Vietnamese WMS Foundation

**Feature**: 001-wms-foundation  
**Date**: 2026-05-07  

---

## Prerequisites

- **Node.js**: ≥ 20 LTS
- **pnpm**: ≥ 9 (`npm i -g pnpm`)
- **Docker & Docker Compose** (optional, for local Postgres — Neon can be used directly)
- Accounts / API keys for: **Neon**, **Upstash** (Redis + QStash), **Cloudinary**

---

## Environment Variables

Create `.env` at repo root (copy from `.env.example`):

```env
# Neon PostgreSQL
DATABASE_URL=postgresql://user:password@host/dbname?sslmode=require

# Upstash Redis
UPSTASH_REDIS_REST_URL=https://...
UPSTASH_REDIS_REST_TOKEN=...

# Upstash QStash
QSTASH_URL=https://qstash.upstash.io
QSTASH_TOKEN=...
QSTASH_CURRENT_SIGNING_KEY=...
QSTASH_NEXT_SIGNING_KEY=...

# Cloudinary
CLOUDINARY_CLOUD_NAME=...
CLOUDINARY_API_KEY=...
CLOUDINARY_API_SECRET=...

# Auth
JWT_PRIVATE_KEY_PATH=./certs/private.pem
JWT_PUBLIC_KEY_PATH=./certs/public.pem
JWT_ISSUER=wms-api

# App
API_PORT=3000
API_BASE_URL=http://localhost:3000
VITE_API_BASE_URL=http://localhost:3000
```

---

## Repository Structure

```
/                               ← repo root
├── apps/
│   ├── api/                    ← Hono TypeScript backend
│   │   ├── src/
│   │   │   ├── index.ts        ← App entry point
│   │   │   ├── routes/         ← Route handlers (modules, notifications, audit, media, webhooks)
│   │   │   ├── services/       ← Business logic services
│   │   │   ├── middleware/     ← Auth guard, rate-limit, QStash verify
│   │   │   ├── db/             ← Drizzle schema + migrations
│   │   │   ├── events/         ← QStash publisher helpers
│   │   │   └── lib/            ← Redis client, Cloudinary client, jose JWT helpers
│   │   ├── tests/
│   │   │   ├── integration/    ← Supertest endpoint tests
│   │   │   └── unit/           ← Service unit tests
│   │   └── package.json
│   │
│   └── web/                    ← Vite + React frontend
│       ├── src/
│       │   ├── main.tsx
│       │   ├── App.tsx
│       │   ├── router/         ← React Router v6 module routes
│       │   ├── layout/         ← Shell, Sidebar, TopBar, NotificationToast
│       │   ├── pages/          ← Dashboard, module landing pages
│       │   ├── components/     ← Shared: ListLayout, DetailLayout, FormLayout, StatusBadge
│       │   ├── hooks/          ← useNotifications, useAuditTrail, useModules
│       │   ├── stores/         ← Zustand stores (ui, auth)
│       │   ├── api/            ← TanStack Query hooks + axios client
│       │   └── i18n/           ← i18next config + vi.json translations
│       ├── tests/
│       │   ├── components/     ← React Testing Library
│       │   └── e2e/            ← Playwright acceptance tests
│       └── package.json
│
├── packages/
│   └── shared/                 ← Shared TypeScript types + Zod schemas
│       └── src/
│           ├── schemas/        ← module.ts, notification.ts, audit.ts, events.ts, common.ts
│           └── types/          ← Inferred types from schemas
│
├── specs/001-wms-foundation/   ← This spec folder
├── .specify/                   ← Spec Kit workflow
├── pnpm-workspace.yaml
├── package.json                ← Root scripts
├── docker-compose.yml          ← Local dev (Postgres only)
└── .env.example
```

---

## Setup Commands

```bash
# 1. Install dependencies
pnpm install

# 2. Generate RSA key pair for JWT
mkdir -p apps/api/certs
openssl genrsa -out apps/api/certs/private.pem 2048
openssl rsa -in apps/api/certs/private.pem -pubout -out apps/api/certs/public.pem

# 3. Run database migrations
pnpm --filter api db:migrate

# 4. Seed reference data (document statuses)
pnpm --filter api db:seed

# 5. Start development servers (both api + web)
pnpm dev
```

---

## Key Development Scripts

| Script | Command | Description |
|---|---|---|
| Start all | `pnpm dev` | API on :3000, Web on :5173 |
| API only | `pnpm --filter api dev` | Hono with `tsx watch` |
| Web only | `pnpm --filter web dev` | Vite HMR |
| Run tests | `pnpm test` | Vitest across all packages |
| Run E2E | `pnpm --filter web e2e` | Playwright |
| DB migrate | `pnpm --filter api db:migrate` | Drizzle migrations |
| DB studio | `pnpm --filter api db:studio` | Drizzle Studio UI |
| Type check | `pnpm typecheck` | tsc --noEmit across all |
| Lint | `pnpm lint` | ESLint across all |

---

## Verifying the Setup

1. Open `http://localhost:5173` → Should see Vietnamese dashboard
2. Open `http://localhost:3000/health` → Should return `{"ok":true,"data":{"status":"ok",...}}`
3. Check Drizzle Studio at `http://localhost:4983` for DB schema

---

## Architecture Flow (EDA)

```
Browser (React) → POST /api/v1/modules
                     ↓
               Hono Handler
                     ↓
               Drizzle → Neon PostgreSQL (write record)
                     ↓
               QStash Publisher → Upstash QStash
                     ↓  (async, HTTP callback)
               POST /api/v1/webhooks/qstash/audit
                     ↓
               Write AuditEntry → Neon PostgreSQL
```
