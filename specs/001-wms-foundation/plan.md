# Implementation Plan: Vietnamese WMS Foundation (EDA)

**Branch**: `001-wms-foundation` | **Date**: 2026-05-07 | **Spec**: [spec.md](./spec.md)  
**Input**: Feature specification from `/specs/001-wms-foundation/spec.md`

---

## Summary

Establish the foundational platform for a Vietnamese warehouse management system using an **Event-Driven Architecture** (EDA). The backend is a TypeScript **Hono** API backed by **Neon PostgreSQL** (via Drizzle ORM), with **Upstash QStash** providing durable domain-event delivery and **Upstash Redis** handling session management and hot-query caching. **Cloudinary** handles media signing. The frontend is **Vite + React 18** in a **pnpm monorepo**, with all UI text in Vietnamese and shared Zod schemas enforcing type safety across both layers.

This phase delivers: the application shell (navigation, routing), three shared layout patterns (list, detail, form), a notification system, an audit trail, document status badges, and EDA plumbing — **not** the full WMS domain modules.

---

## Technical Context

**Language/Version**: TypeScript 5.x · Node.js ≥ 20 LTS (backend) · React 18 (frontend)  
**Primary Dependencies**: Hono, Drizzle ORM, Zod, TanStack Query v5, Zustand, React Router v6, React Hook Form, Radix UI, Tailwind CSS, i18next, Vitest, Playwright, playwright-lighthouse  
**Storage**: Neon PostgreSQL (serverless Postgres) via `@neondatabase/serverless` + Drizzle ORM  
**Events**: Upstash QStash (durable HTTP queue) + Upstash Redis (cache/session/rate-limit)  
**Media**: Cloudinary (signed-upload endpoint)  
**Testing**: Vitest + Supertest (API) · Vitest + RTL + MSW (frontend) · Playwright (E2E acceptance) · playwright-lighthouse (Lighthouse CI scores in Polish phase)  
**Target Platform**: Browser (SPA) + Node.js server · Internal warehouse network (LAN)  
**Project Type**: Web application (frontend + backend + shared types)  
**Performance Goals**: List search/filter ≤ 1s · Form validation feedback ≤ 500ms · Page transitions ≤ 2s · Notifications appear ≤ 1s  
**Constraints**: Vietnamese-only UI · ≥ 80% business logic test coverage · Keyboard navigable · Max 100 DOM records per list page  
**Scale/Scope**: 15 future modules · ~10 concurrent warehouse staff · ~10,000 records per list

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Gate | Criterion | Status | Notes |
|---|---|---|---|
| **I. Code Quality** | Static analysis clean; no dead code; complexity justified | ✅ PASS | ESLint + tsc enforced in CI. All patterns justified in research.md. Monorepo avoids duplication (shared Zod schemas). |
| **II. Testing Standards** | ≥ 80% business logic coverage; all story acceptance tests passing | ✅ PASS | Vitest for unit/integration; Playwright for 6 user story acceptance tests. Coverage gate enforced in CI. **Red phase required**: tests MUST be written before implementation; no bead is marked complete if tests were written after the code. |
| **III. UX Consistency** | All text in Vietnamese; shared components used; keyboard navigable | ✅ PASS | i18next + `vi.json`; shared layout components mandated; Radix UI provides keyboard nav baseline. |
| **IV. Performance** | All response-time budgets met on target hardware | ✅ PASS | TanStack Query debounce for search; paged API for lists; Redis cache for hot queries; budgets embedded in acceptance tests. |

**Post-Design Re-check**: All gates remain green. The EDA layer introduces no violations; complexity is justified by the WMS operational scale and future module count.

---

## Project Structure

### Documentation (this feature)

```text
specs/001-wms-foundation/
├── plan.md              ← This file
├── research.md          ← Phase 0: tech decisions
├── data-model.md        ← Phase 1: entities, events, Redis keys
├── quickstart.md        ← Phase 1: dev setup guide
├── contracts/
│   ├── api.md           ← REST endpoint contracts
│   └── events.md        ← QStash event contracts
└── tasks.md             ← Phase 2 output (/speckit.tasks — NOT created here)
```

### Source Code (repository root)

```text
/
├── apps/
│   ├── api/                          ← Hono TypeScript backend
│   │   ├── src/
│   │   │   ├── index.ts              ← App bootstrap
│   │   │   ├── routes/
│   │   │   │   ├── modules.ts        ← Module registry CRUD
│   │   │   │   ├── notifications.ts  ← Notification list/dismiss
│   │   │   │   ├── audit.ts          ← Audit trail read
│   │   │   │   ├── media.ts          ← Cloudinary sign endpoint
│   │   │   │   ├── auth.ts           ← JWT logout
│   │   │   │   └── webhooks/
│   │   │   │       ├── audit.ts      ← QStash audit consumer
│   │   │   │       └── notification.ts ← QStash notification consumer
│   │   │   ├── services/
│   │   │   │   ├── module.service.ts
│   │   │   │   ├── notification.service.ts
│   │   │   │   ├── audit.service.ts
│   │   │   │   └── media.service.ts
│   │   │   ├── middleware/
│   │   │   │   ├── auth.ts           ← JWT guard
│   │   │   │   ├── rate-limit.ts     ← Redis sliding window
│   │   │   │   └── qstash-verify.ts  ← Upstash signature check
│   │   │   ├── db/
│   │   │   │   ├── schema.ts         ← Drizzle table definitions
│   │   │   │   ├── migrations/       ← Generated migration files
│   │   │   │   └── seed.ts           ← Document status seed data
│   │   │   ├── events/
│   │   │   │   └── publisher.ts      ← QStash publish helpers
│   │   │   └── lib/
│   │   │       ├── redis.ts          ← Upstash Redis client
│   │   │       ├── qstash.ts         ← QStash client
│   │   │       ├── cloudinary.ts     ← Cloudinary client
│   │   │       └── jwt.ts            ← jose JWT sign/verify
│   │   ├── tests/
│   │   │   ├── integration/
│   │   │   └── unit/
│   │   ├── drizzle.config.ts
│   │   └── package.json
│   │
│   └── web/                          ← Vite + React frontend
│       ├── src/
│       │   ├── main.tsx
│       │   ├── App.tsx
│       │   ├── router/
│       │   │   └── index.tsx         ← React Router v6 routes
│       │   ├── layout/
│       │   │   ├── AppShell.tsx      ← Root shell
│       │   │   ├── Sidebar.tsx       ← Module navigation
│       │   │   ├── TopBar.tsx        ← Header
│       │   │   └── NotificationToast.tsx
│       │   ├── pages/
│       │   │   ├── Dashboard.tsx
│       │   │   ├── ModuleNotAvailable.tsx
│       │   │   └── NotFound.tsx
│       │   ├── components/
│       │   │   ├── ListLayout.tsx    ← Shared list shell (search, filter, pagination)
│       │   │   ├── DetailLayout.tsx  ← Shared detail shell (fields + audit)
│       │   │   ├── FormLayout.tsx    ← Shared form shell (fields + validation)
│       │   │   ├── StatusBadge.tsx   ← Colour-coded status badge
│       │   │   ├── AuditTrail.tsx    ← Audit section component
│       │   │   └── PlaceholderControls.tsx ← Export/print/barcode stubs
│       │   ├── hooks/
│       │   │   ├── useModules.ts
│       │   │   ├── useNotifications.ts
│       │   │   └── useAuditTrail.ts
│       │   ├── stores/
│       │   │   ├── ui.store.ts       ← Sidebar open/close, theme
│       │   │   └── auth.store.ts     ← JWT access token, user info
│       │   ├── api/
│       │   │   └── client.ts         ← Axios instance + interceptors
│       │   └── i18n/
│       │       ├── index.ts          ← i18next config
│       │       └── locales/vi.json   ← All Vietnamese strings
│       ├── tests/
│       │   ├── components/
│       │   └── e2e/                  ← Playwright user story tests
│       └── package.json
│
├── packages/
│   └── shared/
│       └── src/
│           ├── schemas/
│           │   ├── module.ts
│           │   ├── notification.ts
│           │   ├── audit.ts
│           │   ├── events.ts
│           │   └── common.ts
│           └── types/
│               └── index.ts
│
├── pnpm-workspace.yaml
├── package.json
├── .env.example
└── docker-compose.yml
```

**Structure Decision**: Option 2 (Web application) — `apps/api` + `apps/web` + `packages/shared` in a pnpm workspace monorepo.

---

## Complexity Tracking

| Justification | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| EDA (QStash events) | Audit writes are side-effects; decoupling them prevents request latency growth as audit complexity grows (future full change-log). | In-process audit write: adds latency to every mutation; breaks when process crashes mid-write. |
| Monorepo (3 packages) | Shared Zod schemas between `api` and `web` prevent contract drift without code duplication. | Separate repos: duplicated type definitions violate constitution principle I. Single project: mixing server and browser concerns breaks build isolation. |
| Redis blocklist | JWT logout requires server-side token invalidation; stateless JWT cannot support this alone. | Without blocklist: logout is cosmetic only; stolen tokens remain valid for their 15-min TTL. |
| i18next (Vietnamese-only) | Externalising strings now costs ~1 sprint but prevents a full string-extraction rewrite if a second language is ever required. | Hardcoded strings: cannot pass constitution gate III ("Vietnamese-only UI") without a mechanism to enforce and audit all strings centrally. |

---

## Implementation Strategy

### Phase 1 — Infrastructure & Shared Foundation (Backend)

**Goal**: Working API server + database migrations + EDA plumbing.  
**Risk**: Neon cold start latency on first connection; mitigated by connection pooling via Neon's HTTP driver.

Tasks (sequential):
1. Initialise pnpm monorepo (`pnpm-workspace.yaml`, root `package.json`, `tsconfig.base.json`)
2. Scaffold `packages/shared`: Zod schemas for all entities + event types
3. Scaffold `apps/api`: Hono app entry, middleware stack (logger, CORS, rate-limit, auth guard)
4. Configure Drizzle schema (`modules`, `audit_entries`, `notifications`, `document_statuses`, `qstash_events`)
5. Generate and run initial DB migration; seed `document_statuses`
6. Implement Upstash Redis client + JWT helpers (sign/verify/blocklist)
7. Implement QStash publisher helper (`events/publisher.ts`)
8. Implement QStash signature-verification middleware

### Phase 2 — Core API Routes (Backend)

**Goal**: All REST endpoints from `contracts/api.md` implemented and tested.  
**Risk**: QStash webhook delivery in local dev requires a public URL; mitigated with `ngrok` or `cloudflare tunnel` in quickstart.

Tasks (sequential):
1. `GET /health`
2. Modules CRUD (`GET`, `POST`, `PATCH`)
3. Notifications API (`GET`, `PATCH dismiss`, `PATCH dismiss-all`)
4. Audit API (`GET /audit/:table/:recordId`)
5. Document Statuses API (`GET /statuses`)
6. Cloudinary sign endpoint (`POST /media/sign`)
7. Auth logout endpoint (`POST /auth/logout`)
8. QStash webhook consumers (`POST /webhooks/qstash/audit`, `POST /webhooks/qstash/notification`) with idempotency guard

**Test deliverable**: Integration test for each endpoint (≥ 1 happy + 1 error path). Coverage gate enforced.

### Phase 3 — Frontend Foundation & Shared UI Components (Web)

**Goal**: Working SPA with Vietnamese navigation, routing, shared layout templates, and all
reusable UI components (list, detail, form, badge, audit, notification) built alongside the
pages that consume them.

Tasks (sequential):
1. Scaffold `apps/web`: Vite + React 18, TypeScript, Tailwind CSS, Radix UI  [→ dd0]
2. Configure i18next with `vi.json` seed (all strings from spec FR-001)  [→ dd0]
3. Implement React Router v6 module-registry-driven routing  [→ 4m0]
4. Implement `AppShell` (Sidebar + TopBar + outlet)  [→ 4m0]
5. Implement `Sidebar`, `TopBar`, `NotificationBell` (polling, badge, dismiss)  [→ 4m0]
6. Implement Zustand `ui.store` (sidebar state) + `auth.store` (token/user)  [→ 4m0]
7. Implement Axios client with JWT interceptor + 401 redirect to login  [→ q35]
8. Implement `Dashboard` page + `MetricCard`, `ModuleGrid` components  [→ si7]
9. Implement shared: `StatusBadge`, `PageHeader`, `EmptyState`  [→ si7]
10. Implement `ModuleNotAvailable` and `NotFound` pages  [→ si7]
11. Implement `PlaceholderControls` (export, print, barcode stubs)  [→ si7]
12. Implement `DataTable`, `FilterBar`, `Pagination` (ListLayout pattern)  [→ x3z]
13. Implement `Module List` page composing ListLayout components  [→ x3z]
14. Implement `AuditTrail`, `RecordDetailGrid` (DetailLayout pattern)  [→ wsi]
15. Implement `Module Detail` page composing DetailLayout components  [→ wsi]
16. Implement `Toast.tsx` + `toast.store` (NotificationToast pattern)  [→ enc]
17. Implement `ModuleFormModal` with React Hook Form + Zod (FormLayout pattern)  [→ enc]

**Test deliverable**: RTL tests per component (Vietnamese text, keyboard nav, badge colours,
auto-dismiss timing) enforced by coverage gate in Phase 4 (express-qm7).

### Phase 4 — Test Coverage Gates

**Goal**: All Phase 2 API routes and all Phase 3 UI components reach ≥ 80% test coverage.

> **Note**: Shared UI components (StatusBadge, DataTable/FilterBar/Pagination, AuditTrail,
> RecordDetailGrid, Toast, ModuleFormModal, PlaceholderControls) are built in Phase 3 beads
> alongside the pages that consume them. Phase 4 enforces the coverage threshold across all
> of them. There are no additional build tasks in this phase.

Tasks:
1. API integration test suite: all Phase 2 routes, happy + error paths  [→ loz]
2. Frontend unit + component coverage gate: all Phase 3 components  [→ qm7]

**Test deliverable**: `pnpm --filter api test:coverage` and `pnpm --filter web test:coverage`
both exit 0 with ≥ 80% across lines, branches, and functions.

### Phase 5 — Integration & Acceptance (E2E)

**Goal**: All 6 user stories pass their Playwright acceptance tests.  
**Risk**: Flaky E2E tests from async notification timing; mitigated by Playwright `waitFor` assertions.

Tasks:
1. Playwright setup (config, MSW baseline, test fixtures)
2. US1 acceptance: Vietnamese dashboard + navigation
3. US2 acceptance: List with search/filter/badge
4. US3 acceptance: Detail + audit trail + back-navigation
5. US4 acceptance: Form validation + success flow
6. US5 acceptance: Notification lifecycle (appear, auto-dismiss, manual close)
7. US6 acceptance: Placeholder controls present in action bars

### Phase 6 — Polish & Constitution Gates

**Goal**: All four constitution gates verified and documented.

Tasks:
1. Vietnamese UI audit — scan all rendered text for non-Vietnamese strings
2. Performance validation — run list search against 500-record fixture; assert ≤ 1s; assert DOM does not render more than 100 records simultaneously (FR-018, constitution IV)
3. Keyboard navigation audit — tab through all shared components
4. Coverage report — verify ≥ 80% business logic coverage across `api` and `web`
5. Static analysis gate — `pnpm lint && pnpm typecheck` must exit 0
6. CI pipeline setup — GitHub Actions workflow enforcing all gates on PR

---

## Dependency Map

```
Phase 1 (infra) → Phase 2 (API) → Phase 3 (frontend + shared components)
                                        │
                                        ├─→ Phase 4 (coverage gates) ──┐
                                        │                               ├─→ Phase 6 (Polish)
                                        └─→ Phase 5 (E2E acceptance) ──┘

[Phase 2 internal: express-ea9 spike → express-dd7 QStash impl; express-q35 auth middleware → protected routes]
[Phase 3 internal: express-dd0 scaffold → express-4m0 AppShell → express-si7/express-x3z/express-wsi/express-enc pages+components]
[Phase 5 internal: express-jfq setup+fixtures → express-k2y, express-98k, express-n88 (US4) in parallel → express-i8j]
```

Note: Phase 4 and Phase 5 can be parallelised once Phase 3 is complete.
Phase 6 requires both Phase 4 AND Phase 5 to be complete.

