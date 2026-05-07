# Data Model: Vietnamese WMS Foundation

**Feature**: 001-wms-foundation  
**Phase**: 1 — Design  
**Date**: 2026-05-07  

---

## Entity Overview

```mermaid
erDiagram
    MODULE {
        uuid id PK
        string slug UK
        string display_name_vi
        int nav_order
        boolean enabled
        string route_path
        timestamp created_at
    }

    AUDIT_ENTRY {
        uuid id PK
        uuid record_id
        string record_table
        string actor_id FK
        string actor_name
        string action_type
        timestamp created_at
    }

    NOTIFICATION {
        uuid id PK
        string severity
        string message_vi
        string target_user_id
        boolean dismissed
        timestamp created_at
        int auto_dismiss_ms
    }

    DOCUMENT_STATUS {
        string code PK
        string label_vi
        string badge_color
        string badge_text_color
    }

    QSTASH_EVENT {
        uuid id PK
        string event_type
        jsonb payload
        string qstash_message_id
        string status
        timestamp created_at
        timestamp processed_at
    }
```

---

## Entity Definitions

### 1. Module

Represents a registered functional area of the WMS application.

| Field | Type | Constraints | Notes |
|---|---|---|---|
| `id` | UUID | PK, default `gen_random_uuid()` | |
| `slug` | VARCHAR(64) | UNIQUE, NOT NULL | e.g., `"hang-hoa"` |
| `display_name_vi` | VARCHAR(128) | NOT NULL | Vietnamese label, e.g., `"Danh mục hàng hóa"` |
| `nav_order` | INTEGER | NOT NULL, default 0 | Ascending sort for nav menu |
| `enabled` | BOOLEAN | NOT NULL, default `true` | Soft-disable without delete |
| `route_path` | VARCHAR(256) | NOT NULL | e.g., `"/hang-hoa"` |
| `created_at` | TIMESTAMPTZ | NOT NULL, default `now()` | |

**Validation rules**:
- `slug` must match `/^[a-z0-9-]+$/`
- `display_name_vi` must not be empty
- `route_path` must start with `/`

**State transitions**: enabled ↔ disabled (admin action)

---

### 2. AuditEntry

Immutable record of who acted on a data entity and when.

| Field | Type | Constraints | Notes |
|---|---|---|---|
| `id` | UUID | PK | |
| `record_id` | UUID | NOT NULL | ID of the affected record |
| `record_table` | VARCHAR(64) | NOT NULL | Table name, e.g., `"modules"` |
| `actor_id` | VARCHAR(128) | NOT NULL | User identifier from JWT |
| `actor_name` | VARCHAR(256) | NOT NULL | Display name snapshot (denormalised) |
| `action_type` | VARCHAR(32) | NOT NULL | `"created"` \| `"updated"` \| `"deleted"` |
| `created_at` | TIMESTAMPTZ | NOT NULL, default `now()` | |

**Notes**: Audit entries are written by a QStash consumer endpoint after `record.created` / `record.updated` events. They are **append-only** — no UPDATE or DELETE is permitted on this table.

---

### 3. Notification

Transient user-facing message surfaced by system events.

| Field | Type | Constraints | Notes |
|---|---|---|---|
| `id` | UUID | PK | |
| `severity` | VARCHAR(16) | NOT NULL | `"success"` \| `"warning"` \| `"error"` |
| `message_vi` | TEXT | NOT NULL | Message body in Vietnamese |
| `target_user_id` | VARCHAR(128) | NULLABLE | NULL = broadcast |
| `dismissed` | BOOLEAN | NOT NULL, default `false` | User manually closed |
| `auto_dismiss_ms` | INTEGER | NOT NULL, default `5000` | 5s per spec SC-007 |
| `created_at` | TIMESTAMPTZ | NOT NULL, default `now()` | |

**State transitions**: `dismissed: false` → `dismissed: true` (user action or auto-dismiss)

---

### 4. DocumentStatus

Reference table for lifecycle state classifications across all modules.

| Field | Type | Constraints | Notes |
|---|---|---|---|
| `code` | VARCHAR(32) | PK | e.g., `"ACTIVE"`, `"DRAFT"`, `"INACTIVE"` |
| `label_vi` | VARCHAR(64) | NOT NULL | Vietnamese display label |
| `badge_color` | VARCHAR(32) | NOT NULL | Hex or CSS color token |
| `badge_text_color` | VARCHAR(32) | NOT NULL | For accessibility contrast |

**Seed data**:

| code | label_vi | badge_color | badge_text_color |
|---|---|---|---|
| `ACTIVE` | `Đang hoạt động` | `#16a34a` | `#ffffff` |
| `INACTIVE` | `Ngừng hoạt động` | `#6b7280` | `#ffffff` |
| `DRAFT` | `Bản nháp` | `#d97706` | `#ffffff` |
| `PENDING` | `Chờ xử lý` | `#2563eb` | `#ffffff` |

---

### 5. QStashEvent (Outbox Tracking)

Internal table tracking domain events published to QStash, used for idempotency and dead-letter analysis.

| Field | Type | Constraints | Notes |
|---|---|---|---|
| `id` | UUID | PK | |
| `event_type` | VARCHAR(64) | NOT NULL | e.g., `"record.created"` |
| `payload` | JSONB | NOT NULL | Full event payload |
| `qstash_message_id` | VARCHAR(256) | NULLABLE | Set after QStash confirms receipt |
| `status` | VARCHAR(16) | NOT NULL, default `"pending"` | `"pending"` \| `"published"` \| `"failed"` |
| `created_at` | TIMESTAMPTZ | NOT NULL, default `now()` | |
| `processed_at` | TIMESTAMPTZ | NULLABLE | Set when consumed |

---

## Shared Audit Columns (Drizzle base object)

All future domain entity tables MUST extend this Drizzle base:

```typescript
// packages/shared/src/db/audit-columns.ts
export const auditColumns = {
  createdBy: varchar('created_by', { length: 128 }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedBy: varchar('updated_by', { length: 128 }).notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
};
```

---

## Event Payloads (QStash)

### `record.created`
```typescript
interface RecordCreatedEvent {
  eventType: 'record.created';
  recordId: string;
  recordTable: string;
  actorId: string;
  actorName: string;
  timestamp: string; // ISO 8601
}
```

### `record.updated`
```typescript
interface RecordUpdatedEvent {
  eventType: 'record.updated';
  recordId: string;
  recordTable: string;
  actorId: string;
  actorName: string;
  timestamp: string;
}
```

### `notification.dispatch`
```typescript
interface NotificationDispatchEvent {
  eventType: 'notification.dispatch';
  severity: 'success' | 'warning' | 'error';
  messageVi: string;
  targetUserId?: string;
  autoDismissMs?: number;
}
```

---

## Redis Key Patterns (Upstash)

| Key Pattern | Type | TTL | Purpose |
|---|---|---|---|
| `blocklist:{jti}` | STRING | 15min | JWT blocklist for logout |
| `list-cache:{table}:{hash}` | STRING (JSON) | 30s | Hot list query results |
| `ratelimit:{ip}:{minute}` | STRING (int) | 60s | Sliding window rate limiter |
| `session:{userId}` | HASH | 7d | Refresh token metadata |
