# API Contracts: Vietnamese WMS Foundation

**Feature**: 001-wms-foundation  
**Phase**: 1 — Design  
**Format**: OpenAPI 3.1 (summarised) — Zod schemas in `packages/shared/src/schemas/`  
**Base URL**: `/api/v1`  
**Auth header**: `Authorization: Bearer <access_token>` (all endpoints except `/health`)

---

## Global Response Envelope

All endpoints return this envelope:

```typescript
// Success
{ "ok": true, "data": T, "meta"?: PaginationMeta }

// Error
{ "ok": false, "error": { "code": string, "message": string, "fields"?: Record<string, string> } }
```

---

## 1. Health

### `GET /health`
No auth required.

**Response 200**:
```json
{ "ok": true, "data": { "status": "ok", "timestamp": "ISO8601" } }
```

---

## 2. Modules

### `GET /api/v1/modules`
List all registered modules (navigation registry).

**Response 200**:
```json
{
  "ok": true,
  "data": [
    {
      "id": "uuid",
      "slug": "hang-hoa",
      "displayNameVi": "Danh mục hàng hóa",
      "navOrder": 1,
      "enabled": true,
      "routePath": "/hang-hoa"
    }
  ]
}
```

### `POST /api/v1/modules`
Register a new module (admin).

**Request body** (Zod: `CreateModuleSchema`):
```json
{
  "slug": "hang-hoa",
  "displayNameVi": "Danh mục hàng hóa",
  "navOrder": 1,
  "routePath": "/hang-hoa"
}
```

**Response 201**: Created module object.  
**Error 409**: Slug already exists.

### `PATCH /api/v1/modules/:slug`
Update module (toggle enabled, rename).

**Request body** (Zod: `UpdateModuleSchema`, all fields optional):
```json
{ "displayNameVi": "...", "navOrder": 2, "enabled": false }
```

**Response 200**: Updated module object.

---

## 3. Notifications

### `GET /api/v1/notifications`
List unread notifications for authenticated user.

**Query params**: `?page=1&limit=20`

**Response 200**:
```json
{
  "ok": true,
  "data": [...],
  "meta": { "page": 1, "limit": 20, "total": 45 }
}
```

### `PATCH /api/v1/notifications/:id/dismiss`
Mark a notification as dismissed.

**Response 200**: Updated notification object.

### `PATCH /api/v1/notifications/dismiss-all`
Dismiss all notifications for the current user.

**Response 200**: `{ "ok": true, "data": { "dismissed": number } }`

---

## 4. Audit

### `GET /api/v1/audit/:table/:recordId`
Fetch audit trail for a specific record.

**Response 200**:
```json
{
  "ok": true,
  "data": [
    {
      "id": "uuid",
      "actorId": "user-123",
      "actorName": "Nguyễn Văn A",
      "actionType": "created",
      "createdAt": "2026-05-07T10:00:00Z"
    }
  ]
}
```

---

## 5. Document Statuses

### `GET /api/v1/statuses`
List all document status definitions.

**Response 200**:
```json
{
  "ok": true,
  "data": [
    { "code": "ACTIVE", "labelVi": "Đang hoạt động", "badgeColor": "#16a34a", "badgeTextColor": "#ffffff" }
  ]
}
```

---

## 6. Media (Cloudinary)

### `POST /api/v1/media/sign`
Generate a Cloudinary signed-upload token (frontend uploads directly).

**Request body**:
```json
{ "folder": "wms-assets", "publicId": "optional-override" }
```

**Response 200**:
```json
{
  "ok": true,
  "data": {
    "signature": "...",
    "timestamp": 1715000000,
    "apiKey": "...",
    "cloudName": "...",
    "folder": "wms-assets"
  }
}
```

---

## 7. QStash Webhook Consumers

These endpoints are called by QStash (not by the browser). They MUST verify the `Upstash-Signature` header.

### `POST /api/v1/webhooks/qstash/audit`
Consume `record.created` / `record.updated` events. Writes an `AuditEntry` row.

**Expected body**: `RecordCreatedEvent | RecordUpdatedEvent`  
**Response 200**: `{ "ok": true }`

### `POST /api/v1/webhooks/qstash/notification`
Consume `notification.dispatch` events. Writes a `Notification` row.

**Expected body**: `NotificationDispatchEvent`  
**Response 200**: `{ "ok": true }`

---

## 8. Auth (Foundation Guards — Full Auth Module Deferred)

### `POST /api/v1/auth/logout`
Revokes the current access token by adding its JTI to the Redis blocklist.

**Response 200**: `{ "ok": true }`

---

## Zod Schema Locations

| Schema | Location in `packages/shared` |
|---|---|
| `CreateModuleSchema` | `src/schemas/module.ts` |
| `UpdateModuleSchema` | `src/schemas/module.ts` |
| `NotificationSchema` | `src/schemas/notification.ts` |
| `AuditEntrySchema` | `src/schemas/audit.ts` |
| `DocumentStatusSchema` | `src/schemas/status.ts` |
| `QStashAuditEventSchema` | `src/schemas/events.ts` |
| `QStashNotificationEventSchema` | `src/schemas/events.ts` |
| `PaginationMetaSchema` | `src/schemas/common.ts` |
| `ApiResponseSchema<T>` | `src/schemas/common.ts` |
