# API Contracts: Auth & Authorization

Base URL: `/api/v1`

All responses follow the shared `ApiResponseSchema` from `packages/shared/src/schemas/common.ts`.

---

## Public Endpoints (no auth required)

### POST /auth/login

**Request**:
```json
{
  "username": "string (required)",
  "password": "string (required)"
}
```

**Success 200**:
```json
{
  "ok": true,
  "data": {
    "token": "string (JWT RS256)",
    "user": {
      "id": "uuid",
      "username": "string",
      "fullName": "string",
      "employeeCode": "string",
      "role": "system_administrator | hr_manager | ...",
      "email": "string | null"
    }
  }
}
```

**Errors**:
| Status | code | message |
|--------|------|---------|
| 401 | `INVALID_CREDENTIALS` | `Sai tài khoản hoặc mật khẩu` |
| 401 | `ACCOUNT_LOCKED` | `Tài khoản bị khóa. Vui lòng liên hệ quản trị viên` |
| 401 | `ACCOUNT_INACTIVE` | `Tài khoản không hoạt động` |
| 401 | `ACCOUNT_DELETED` | `Tài khoản không tồn tại` |

---

## Authenticated Endpoints (Bearer JWT required)

### POST /auth/logout

**Headers**: `Authorization: Bearer <token>`

**Success 200**:
```json
{ "ok": true, "data": { "message": "Đã đăng xuất thành công" } }
```

---

### GET /auth/me

Returns current authenticated user profile.

**Success 200**:
```json
{
  "ok": true,
  "data": {
    "id": "uuid",
    "username": "string",
    "fullName": "string",
    "employeeCode": "string",
    "role": "string",
    "email": "string | null",
    "status": "active"
  }
}
```

---

## User Management (Admin/HR only)

### GET /users

List users. Requires role with `users:list` permission.

**Query params**: `?status=active|inactive|locked|deleted&search=<string>&page=1&limit=20`

**Success 200**:
```json
{
  "ok": true,
  "data": [{ "id": "...", "username": "...", "fullName": "...", "role": "...", "status": "..." }],
  "meta": { "page": 1, "limit": 20, "total": 42 }
}
```

---

### POST /users

Create user. Requires `users:create` permission (hr_manager, system_administrator).

**Request**:
```json
{
  "username": "string (3-64 chars, alphanumeric + underscore)",
  "password": "string (min 8 chars)",
  "fullName": "string",
  "employeeCode": "string",
  "role": "system_administrator | hr_manager | ...",
  "email": "string (optional)"
}
```

**Success 201**:
```json
{ "ok": true, "data": { "id": "uuid", "username": "...", ... } }
```

**Errors**:
| Status | code | message |
|--------|------|---------|
| 409 | `DUPLICATE_USERNAME` | `Tên tài khoản đã tồn tại` |
| 409 | `DUPLICATE_EMPLOYEE_CODE` | `Mã nhân viên đã tồn tại` |
| 422 | `VALIDATION_ERROR` | Field-level validation errors |

---

### GET /users/:id

Get user by ID. Requires `users:read` permission.

---

### PATCH /users/:id

Update user info. Requires `users:update` permission (system_administrator only for role changes).

**Request** (all fields optional):
```json
{
  "fullName": "string",
  "email": "string",
  "role": "string"
}
```

---

### PATCH /users/:id/status

Change account status. Requires `users:manage_status` permission (system_administrator).

**Request**:
```json
{ "status": "active | inactive | locked | deleted" }
```

**Errors**:
| Status | code | message |
|--------|------|---------|
| 403 | `CANNOT_SELF_DELETE` | `Không thể xóa tài khoản của chính mình` |

---

## Authorization Errors (all protected endpoints)

| Status | code | message |
|--------|------|---------|
| 401 | `SESSION_EXPIRED` | `Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại` |
| 403 | `FORBIDDEN` | `Bạn không có quyền truy cập chức năng này` |
