# Research: Hệ thống Xác thực và Phân quyền

## Decision 1: Password Hashing — bcrypt

**Decision**: Dùng `bcrypt` (gói `bcryptjs` hoặc native node `bcrypt`).

**Rationale**:
- Dự án đã có `jose` (RS256) và không có argon2 nào trong deps. bcrypt đã được field-tested rộng rãi trên Node.js.
- `bcryptjs` là pure-JS, không cần native addons, tương thích tốt với môi trường Edge/Serverless (Neon/Vercel).
- argon2 yêu cầu native bindings (node-gyp); sẽ gây friction trong CI và deployment.
- Cost factor mặc định 10 là đủ cho mục tiêu bảo mật của WMS nội bộ (< 300ms/hash).

**Alternatives considered**:
- `argon2`: Mạnh hơn nhưng native deps; rejected vì complexity overhead không cần thiết cho phase này.
- `scrypt` (Node built-in): Tốt nhưng API async callbacks phức tạp hơn; bcrypt simplicity wins.

**Package**: `bcryptjs` + `@types/bcryptjs` (pure JS, no native compilation needed)

---

## Decision 2: Session Inactivity — JWT short-lived + Redis sliding window

**Decision**: JWT access token (15 phút) + Redis key tracking `last_active:{userId}` với TTL 1 giờ.

**Rationale**:
- Spec yêu cầu "1 giờ không hoạt động" (inactivity timeout), không phải absolute expiry.
- Đã có cơ sở hạ tầng Redis (Upstash) với mock fallback.
- Mỗi request authenticated sẽ SETEX `session:active:{userId}` với TTL 3600.
- Middleware kiểm tra key này còn tồn tại không trước khi cho phép request qua.
- Đơn giản hơn refresh token flow; phù hợp với "không nhớ mật khẩu" constraint.

**Alternatives considered**:
- Refresh token: Phức tạp hơn, cần thêm endpoint và bảng DB; overkill cho phase này.
- DB sessions table: Đọc DB mỗi request sẽ ảnh hưởng p95 latency; Redis là đúng chỗ.

---

## Decision 3: RBAC — Role enum trong DB users table

**Decision**: Cột `role` kiểu `varchar` trong bảng `users`, validate qua Zod enum ở application layer.

**Rationale**:
- Spec nêu rõ đúng 7 role cố định, không thay đổi trong phase này.
- Không cần bảng `roles` riêng (YAGNI — spec nói 1 role/account, không đổi cấu trúc).
- Permissions được hardcode trong middleware map (role → set of allowed actions).
- Đơn giản, testable, không cần JOIN.

**Alternatives considered**:
- Bảng `roles` + `permissions` riêng: Overkill cho 7 role cố định; sẽ xem xét khi spec thay đổi.
- Bitfield permissions: Không readable; rejected vì constitution yêu cầu code readable.

---

## Decision 4: Audit Log — Tái sử dụng bảng `audit_entries` hiện có

**Decision**: Dùng bảng `audit_entries` đã có, với `record_table = 'users'` và `action_type` mở rộng.

**Rationale**:
- Bảng đã có đủ fields: actorId, actorName, actionType, recordId, diff, createdAt.
- `AuditService.listAuditEntries()` đã hoạt động.
- Thêm action types mới: `login_success`, `login_failure`, `logout`, `account_locked`, etc.
- Không cần bảng auth-specific riêng.

**Alternatives considered**:
- Bảng `auth_audit_log` riêng: Duplication; violated constitution "Duplication is prohibited".

---

## Decision 5: Existing Code Reuse

- `apps/api/src/lib/jwt.ts`: Giữ nguyên `signAccessToken`, `verifyToken`, `addToBlocklist`, `isBlocklisted`.
- `apps/api/src/middleware/auth.ts`: Extend để thêm RBAC check (thêm `requireRole` middleware mới).
- `apps/api/src/routes/auth.ts`: Thay thế hardcoded logic bằng `UserService`.
- `apps/web/src/stores/auth.store.ts`: Extend `UserInfo` để thêm `role` field.
- `apps/web/src/router/index.tsx`: Thêm `PrivateRoute` guard component.
- Bảng `users` cần thêm mới vào `schema.ts` và `bootstrap()` trong `db/index.ts`.
