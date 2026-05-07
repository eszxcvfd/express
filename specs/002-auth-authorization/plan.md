# Implementation Plan: Hệ thống Xác thực và Phân quyền

**Branch**: `002-auth-authorization` | **Date**: 2026-05-07 | **Spec**: [spec.md](./spec.md)  
**Input**: Feature specification from `/specs/002-auth-authorization/spec.md`

## Summary

Xây dựng hệ thống xác thực và phân quyền (Authentication & Authorization) cho WMS. Thay thế hardcoded placeholder login bằng xác thực thực tế qua bcrypt + JWT RS256. Thêm bảng `users` vào schema, xây dựng RBAC middleware theo 7 role cố định, và ghi audit log cho toàn bộ hành động bảo mật. Frontend cập nhật để hiển thị đúng thông tin user theo role.

---

## Technical Context

**Language/Version**: TypeScript 5.x, Node.js LTS  
**Primary Dependencies**: Hono (API), drizzle-orm (DB), jose (JWT RS256), bcryptjs (password hash), @upstash/redis (session/blocklist), React + TanStack Query (Frontend)  
**Storage**: PostgreSQL (Neon) + PGlite (dev/test), Redis (Upstash) for session sliding window và JWT blocklist  
**Testing**: Vitest (unit + integration), PGlite in-memory, mock Redis  
**Target Platform**: Node.js server (Hono), Browser (React Vite SPA)  
**Project Type**: Web service + SPA  
**Performance Goals**: Login p95 < 500ms, RBAC check < 5ms, audit log write async non-blocking  
**Constraints**: Tất cả error messages bằng tiếng Việt; không trả về password; coverage ≥ 80%  
**Scale/Scope**: ~50 users nội bộ

---

## Constitution Check

| Gate | Status | Notes |
|------|--------|-------|
| I. Code Quality | ✅ | Không có abstraction thừa; bcrypt/RBAC là yêu cầu thực, không speculative |
| II. Testing Standards | ✅ | Vitest tests cho UserService, authMiddleware, RBAC trước khi implement |
| III. UX Consistency | ✅ | 100% error messages tiếng Việt; tái dùng shared components |
| IV. Performance | ✅ | bcrypt cost=10 (~80ms/hash); JWT verify ~2ms; Redis check ~5ms — tổng < 200ms p95 |

---

## Project Structure

### Documentation (this feature)

```text
specs/002-auth-authorization/
├── plan.md              ← this file
├── research.md          ← Phase 0 decisions
├── data-model.md        ← Phase 1 entities
├── quickstart.md        ← Phase 1 dev setup
├── contracts/
│   └── api-contracts.md ← Phase 1 API contracts
└── tasks.md             ← Phase 2 (speckit-tasks output)
```

### Source Code

```text
apps/api/src/
├── db/
│   ├── schema.ts         MODIFY — add users table
│   └── index.ts          MODIFY — add users table to bootstrap()
├── lib/
│   └── jwt.ts            MODIFY — extend signAccessToken to include role in payload
├── middleware/
│   ├── auth.ts           MODIFY — add session sliding window check + DB status check
│   └── rbac.ts           NEW — requirePermission(permission) middleware factory
├── routes/
│   ├── auth.ts           MODIFY — wire to UserService, replace hardcoded logic
│   └── users.ts          NEW — CRUD user management endpoints
└── services/
    └── user.service.ts   NEW — business logic: create/read/update/status/hash

apps/api/src/db/
└── seed.ts               MODIFY — seed default admin user

packages/shared/src/schemas/
└── auth.ts               NEW — shared Zod schemas: LoginRequest, UserResponse, UserRole enum

apps/web/src/
├── stores/
│   └── auth.store.ts     MODIFY — add role to UserInfo
├── api/
│   └── auth.ts           NEW — TanStack Query hooks: useLogin, useLogout, useMe
├── pages/
│   └── LoginPage.tsx     MODIFY — wire to real API via useLogin hook
├── components/
│   └── guards/
│       └── PrivateRoute.tsx  NEW — route guard checking auth state
└── router/
    └── index.tsx         MODIFY — wrap protected routes in PrivateRoute
```

---

## Implementation Strategy

### Phase 1 — Database & Core Auth (prerequisite for everything)

**Tasks**:
1. Install `bcryptjs` + `@types/bcryptjs` (pnpm add)
2. Add `users` table to `apps/api/src/db/schema.ts`
3. Update `bootstrap()` in `db/index.ts` to CREATE TABLE users
4. Extend `signAccessToken()` in `jwt.ts` to include `role` in JWT payload
5. Create `user.service.ts` with methods:
   - `findByUsername(username)` → User | null
   - `verifyPassword(plain, hash)` → boolean  
   - `createUser(data)` → User
   - `updateUser(id, data)` → User
   - `changeStatus(id, status, actorId)` → void (+ audit log)
   - `changeRole(id, role, actorId)` → void (+ audit log)
   - `listUsers(filters)` → { users, total }
6. Write unit tests for UserService (PGlite in-memory)

**Verify**: `pnpm --filter @wms/api test` passes; bootstrap() creates users table without error

---

### Phase 2 — API Routes

**Tasks**:
7. Update `routes/auth.ts`: replace hardcoded admin check with UserService.findByUsername + verifyPassword + status check + audit log
8. Add GET `/auth/me` endpoint
9. Create `routes/users.ts` with endpoints: GET /users, POST /users, GET /users/:id, PATCH /users/:id, PATCH /users/:id/status
10. Create `middleware/rbac.ts` with `requirePermission(permission)` middleware factory and ROLE_PERMISSIONS map
11. Update `apps/api/src/index.ts` to register `/api/v1/users` route (auth + rbac guarded)
12. Update `auth.ts` middleware to check `session:active:{userId}` in Redis (sliding window) + re-check user status from DB
13. Write integration tests for auth routes (login/logout/me) and user CRUD routes

**Verify**: All auth integration tests pass; RBAC blocks unauthorized role access with Vietnamese error

---

### Phase 3 — Frontend Integration

**Tasks**:
14. Add `role` field to `UserInfo` in `auth.store.ts`
15. Create `packages/shared/src/schemas/auth.ts` with Zod schemas and export from `packages/shared/src/index.ts`
16. Create `apps/web/src/api/auth.ts` with TanStack Query mutations: `useLogin`, `useLogout`, `useCurrentUser`
17. Update `LoginPage.tsx` to use `useLogin` hook; wire form errors to Vietnamese messages from API
18. Create `PrivateRoute` component that redirects unauthenticated users to `/dang-nhap`
19. Update router to wrap protected routes in `PrivateRoute`
20. Update seed.ts to insert default admin with hashed password

**Verify**: Login flow works end-to-end; unauthenticated access redirects to /dang-nhap

---

### Phase 4 — Polish & Quality Gates

**Tasks**:
21. Vietnamese UI audit: check all error messages, labels, toasts are in Vietnamese
22. Run coverage report: `pnpm --filter @wms/api test --coverage` → must be ≥ 80%
23. Performance test: measure login endpoint p95 locally (expect < 500ms)
24. Dead code sweep: remove unused imports created by route changes
25. Update seed.ts to use real bcrypt hash for default admin

**Verify**: All 4 constitution gates pass; tests green; no TS errors

---

## Complexity Tracking

No violations. All patterns demanded by current requirements:
- `UserService`: required because business logic (hash, status check) must not live in routes
- `RBAC middleware`: required by spec FR-013 for role-based access control
- `bcryptjs`: required by spec FR-006 for password hashing

---

## Implementation Notes

### Inactivity Session (1 hour)
Mỗi authenticated request → `SETEX session:active:{userId} 3600 "1"` trong Redis.
Middleware kiểm tra key này trước khi cho phép request:
```typescript
const isActive = await redis.get(`session:active:${userId}`)
if (!isActive) return 401 SESSION_EXPIRED
```

### Status Check Real-time
Middleware phải query DB để kiểm tra `users.status` trên mỗi request vì admin có thể lock user đang active.
Để tối ưu: cache status trong Redis với TTL ngắn (30s) → tradeoff 30s delay vs DB hit mỗi request.
**Decision**: Phase này query DB thẳng (simple); cache sẽ xem xét khi có performance issue thực tế.

### Self-delete Protection
`PATCH /users/:id/status` với `status: 'deleted'` phải check `actorId === id` → return 403 `CANNOT_SELF_DELETE`.
