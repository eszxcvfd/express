# Research: Vietnamese WMS Foundation — Event-Driven Architecture Stack

**Feature**: 001-wms-foundation  
**Phase**: 0 — Research  
**Date**: 2026-05-07  

---

## Architecture Decision: Event-Driven Architecture (EDA)

- **Decision**: Adopt an **asynchronous, event-driven architecture** using QStash as the message broker for background jobs and Redis (Upstash) as the shared state / pub-sub cache layer. The backend exposes synchronous REST endpoints for request-response patterns (UI interactions) and emits domain events to QStash for all side-effects (notifications, audit writes, background compute).
- **Rationale**: The WMS will eventually handle high-throughput warehouse operations (stock-in, packing, picking). EDA decouples producers (API handlers) from consumers (notifications, audit logging, report generation), making the system resilient and horizontally scalable. QStash's HTTP-based delivery over Upstash means no long-lived broker to maintain.
- **Alternatives considered**:
  - **Polling**: Too chatty; does not scale to warehouse throughput.
  - **WebSockets + Redis Pub/Sub only**: No durability for messages; risk of dropped events.
  - **RabbitMQ / Kafka**: Requires self-managed infra; overkill for current scale; Upstash gives hosted equivalents.

---

## Decision 1: Backend — TypeScript (Node.js)

- **Decision**: TypeScript with **Hono** (ultra-lightweight HTTP framework) running on Node.js (≥ 20 LTS).
- **Rationale**: User mandated TypeScript. Hono offers first-class TypeScript types, runs on edge/node/serverless interchangeably, and is significantly lighter than Express or NestJS. Its middleware model cleanly maps to EDA hooks (emit domain event after handler returns).
- **Alternatives considered**:
  - **NestJS**: Too heavyweight for a foundation phase; hidden DI complexity conflicts with constitution principle I (no unjustified abstraction).
  - **Express**: No first-class TypeScript; manual type stubs required.
  - **Fastify**: Good alternative, but Hono's edge-native design aligns better with Upstash serverless.
- **Supplements added**: **Zod** for runtime schema validation and type inference (contracts between layers), **Drizzle ORM** for type-safe Neon PostgreSQL access.

---

## Decision 2: Frontend — Vite + React

- **Decision**: **Vite** as the build tool with **React 18** (using `@vitejs/plugin-react`). State management via **Zustand** (lightweight, no boilerplate). Data fetching via **TanStack Query v5** (server state, caching, optimistic updates).
- **Rationale**: User mandated Vite + React. Zustand replaces Redux for the foundation phase (constitution principle I: no unjustified complexity). TanStack Query handles list pagination, search debounce, and cache invalidation without custom state machines.
- **Alternatives considered**:
  - **Redux Toolkit**: Over-engineered for 15 planned modules at this scale.
  - **SWR**: Less flexible than TanStack Query for pagination/filter patterns.
  - **MobX**: Reactive model requires more conceptual overhead.
- **Supplements added**: **React Router v6** for SPA navigation (module routing), **React Hook Form + Zod resolver** for form validation with Vietnamese error messages, **Radix UI** (headless) + **Tailwind CSS** for accessible, unstyled base components.

---

## Decision 3: Database — Neon PostgreSQL

- **Decision**: **Neon PostgreSQL** (serverless Postgres) accessed via **Drizzle ORM** with the `@neondatabase/serverless` driver.
- **Rationale**: User mandated Neon. Neon's branching fits the multi-feature spec workflow (branch per feature = separate DB branch). Drizzle provides fully typed migrations and queries without runtime overhead.
- **Alternatives considered**:
  - **Prisma**: Slower cold starts; binary engine does not suit serverless edge; migration UX worse than Drizzle.
  - **Raw SQL**: No type safety; violates constitution principle I (readability).
- **Schema strategy**: Single `public` schema. Each domain entity gets its own table. Audit columns (`created_by`, `created_at`, `updated_by`, `updated_at`) are shared via a Drizzle base object.

---

## Decision 4: Event Broker — Upstash QStash

- **Decision**: **Upstash QStash** for durable, HTTP-delivered message queuing. Events are published from API handlers via the QStash REST API and consumed by dedicated webhook endpoints on the backend.
- **Rationale**: QStash is serverless, fully managed, and integrates with any HTTP endpoint — no long-running consumer process required. Supports retries, dead-letter queues, and scheduling out of the box. Perfectly suited for audit logging, notification dispatch, and future report generation.
- **Event types for foundation**:
  - `record.created` — triggers audit entry write
  - `record.updated` — triggers audit entry write
  - `notification.dispatch` — triggers notification creation
- **Alternatives considered**:
  - **BullMQ (Redis)**: Requires persistent Redis connection per worker; more ops burden.
  - **AWS SQS**: Vendor lock-in; not requested.
  - **In-process event emitter**: No durability; events lost on process crash.

---

## Decision 5: Cache / Session — Upstash Redis

- **Decision**: **Upstash Redis** via `@upstash/redis` for:
  - Session token caching (JWT blocklist for logout)
  - Search/filter result caching for hot list queries (TTL: 30s)
  - Rate limiting middleware (sliding window counter)
- **Rationale**: Upstash Redis is HTTP-native, fully serverless, and pairs naturally with QStash. Avoids the need for a socket-based Redis client in serverless environments.
- **Alternatives considered**:
  - **In-memory cache**: Not shared across instances; breaks horizontal scaling.
  - **Neon row caching**: DB-level; does not solve session or rate-limiting needs.

---

## Decision 6: Media Storage — Cloudinary

- **Decision**: **Cloudinary** for all media uploads (product images, document attachments in future modules). The foundation exposes a signed-upload endpoint; actual uploads bypass the backend (Cloudinary's direct-upload SDK).
- **Rationale**: User mandated Cloudinary. The foundation only needs the signed-upload plumbing; actual media usage is deferred to module-specific features.
- **SDK**: `cloudinary` (v2, Node.js) on backend for signing; `@cloudinary/react` or plain `cloudinary-core` on frontend for transformations.
- **Alternatives considered**:
  - **S3 / Supabase Storage**: Not requested; no advantage in this context.

---

## Decision 7: Authentication

- **Decision**: **JWT (RS256)** tokens issued by the backend. Access token (15min TTL) + Refresh token (7d TTL stored in `httpOnly` cookie). Blocklist managed in Upstash Redis.
- **Rationale**: The spec states auth is a prerequisite; the foundation must wire the guard middleware but not implement the full auth module. JWT + Redis blocklist satisfies the "session expires → redirect to login" requirement (FR-016) without a full auth module in scope.
- **Supplements**: `jose` library (pure-JS, no native deps) for JWT sign/verify.

---

## Decision 8: Testing Strategy

- **Backend**: **Vitest** (runs TypeScript natively, Jest-compatible API) + **Supertest** for HTTP integration tests.
- **Frontend**: **Vitest** + **React Testing Library** + **MSW (Mock Service Worker)** for API mocking.
- **E2E**: **Playwright** for acceptance scenario validation (each user story has ≥1 Playwright test).
- **Coverage target**: ≥ 80% business logic lines (constitution gate II).
- **Rationale**: Vitest across both workspaces eliminates the Jest/Babel configuration tax. MSW provides realistic API mocking without a running server.

---

## Decision 9: Monorepo Structure

- **Decision**: **pnpm workspaces** monorepo with three packages: `apps/api` (Hono backend), `apps/web` (Vite + React), `packages/shared` (Zod schemas, TypeScript types shared between front and back).
- **Rationale**: Sharing Zod schemas between layers eliminates contract drift. pnpm workspaces keep the dependency tree lean. `packages/shared` enforces single source of truth for API contracts (constitution principle I: no duplication).
- **Alternatives considered**:
  - **Turborepo**: Adds build orchestration overhead; deferred to later scale.
  - **Nx**: Too heavyweight for foundation phase.
  - **Separate repos**: Breaks shared-type benefit entirely.

---

## Decision 10: Additional Recommended Technologies

| Technology | Role | Justification |
|---|---|---|
| **Hono** | Backend HTTP framework | Lightweight, TypeScript-native |
| **Drizzle ORM** | Type-safe DB access | Neon-compatible, migration-safe |
| **Zod** | Runtime validation + types | Single contract definition shared front/back |
| **TanStack Query v5** | Frontend server state | Pagination, caching, optimistic UI |
| **Zustand** | Frontend client state | Simple, no boilerplate |
| **React Router v6** | SPA routing | Module navigation, nested routes |
| **React Hook Form** | Form management | Integrates with Zod, field-level errors |
| **Radix UI** | Headless accessible components | Keyboard nav (SC-009), status badges |
| **Tailwind CSS** | Utility CSS | Rapid, consistent styling |
| **Vitest** | Unit/integration testing | TypeScript-native, fast |
| **Playwright** | E2E / acceptance tests | User story validation |
| **MSW** | API mock for frontend tests | Realistic without server |
| **jose** | JWT sign/verify | Pure-JS, no native deps |
| **pnpm workspaces** | Monorepo management | Shared types, lean deps |
| **i18next** | Internationalisation scaffold | Vietnamese strings externalised |
| **Docker Compose** | Local dev environment | Deterministic local setup |

---

## Resolved Unknowns

| Unknown | Resolution |
|---|---|
| HTTP framework | Hono (TypeScript-native, lightweight) |
| ORM | Drizzle ORM with Neon serverless driver |
| Frontend state | Zustand (client) + TanStack Query (server) |
| Form validation | React Hook Form + Zod resolver |
| Auth mechanism | JWT RS256 + Redis blocklist |
| Test tooling | Vitest + RTL + Playwright + MSW |
| Monorepo strategy | pnpm workspaces (3 packages) |
| i18n approach | i18next with `vi` namespace, no multi-language in scope |
| Media upload | Cloudinary signed-upload (foundation plumbing only) |

---

## Proposed Tech Stack for User Approval

```
Backend:   TypeScript (Node 20) · Hono · Drizzle ORM · Zod · jose
Database:  Neon PostgreSQL (serverless)
Events:    Upstash QStash (durable HTTP queue)
Cache:     Upstash Redis (session blocklist, hot query cache, rate-limit)
Media:     Cloudinary (signed upload)
Frontend:  Vite + React 18 · React Router v6 · TanStack Query · Zustand
           React Hook Form · Zod · Radix UI · Tailwind CSS · i18next
Testing:   Vitest · React Testing Library · MSW · Playwright
Monorepo:  pnpm workspaces
DevOps:    Docker Compose (local) · GitHub Actions (CI)
```
