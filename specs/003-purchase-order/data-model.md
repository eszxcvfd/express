# Data Model: Quy trình đặt hàng

**Branch**: `003-purchase-order` | **Date**: 2026-05-08 | **Updated**: 2026-05-09 (bổ sung supplier_portal)

## Entities & Drizzle Schema (additions to `schema.ts`)

### 1. `products`

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| id | varchar(32) | PK | e.g. `prod-001` |
| name | varchar(256) | NOT NULL | |
| sku | varchar(64) | UNIQUE NOT NULL | |
| category | varchar(64) | NOT NULL | |
| unit | varchar(32) | NOT NULL | kg, chai, gói… |
| price | integer | NOT NULL | VND, base price |
| description | text | | |
| createdAt | timestamp+tz | defaultNow | |

### 2. `suppliers`

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| id | varchar(32) | PK | e.g. `sup-001` |
| name | varchar(256) | NOT NULL | |
| email | varchar(256) | | |
| phone | varchar(32) | | |
| address | text | | |
| taxCode | varchar(32) | | |
| status | varchar(16) | default `active` | active / inactive |
| createdAt | timestamp+tz | defaultNow | |

### 2B. `users` (modification) 🆕

Add column to existing `users` table:

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| supplierId | varchar(32) | FK → suppliers.id, nullable | Only populated for `supplier_portal` role |

Business rule: When `users.role = 'supplier_portal'`, `supplierId` MUST NOT be null. Enforced at application layer (service + API validation).

### 3. `warehouses`

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| id | varchar(32) | PK | e.g. `wh-001` |
| name | varchar(256) | NOT NULL | |
| code | varchar(64) | UNIQUE NOT NULL | |
| address | text | | |
| managerName | varchar(256) | | |
| managerPhone | varchar(32) | | |
| status | varchar(16) | default `active` | |
| createdAt | timestamp+tz | defaultNow | |

### 4. `supplier_products`

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| id | uuid | PK defaultRandom | |
| supplierId | varchar(32) | FK → suppliers.id NOT NULL | |
| productId | varchar(32) | FK → products.id NOT NULL | |
| priceAtSupplier | integer | | VND, may differ from base price |
| leadTimeDays | integer | | delivery lead time |
| isActive | boolean | default true | |

Unique constraint: `(supplierId, productId)`

### 5. `import_plans`

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| id | uuid | PK defaultRandom | |
| planCode | varchar(64) | UNIQUE NOT NULL | auto-generated: `KH-YYYYMM-NNNN` |
| qualityStaffId | uuid | FK → users.id NOT NULL | creator |
| warehouseId | varchar(32) | FK → warehouses.id NOT NULL | |
| expectedDate | timestamp+tz | NOT NULL | kỳ nhập hàng |
| periodNote | text | | ghi chú kỳ |
| status | varchar(64) | NOT NULL default `DRAFT` | see enum below |
| accountingNote | text | | lý do từ chối / ghi chú kế toán |
| accountingActorId | uuid | FK → users.id | |
| accountingActedAt | timestamp+tz | | |
| createdAt | timestamp+tz | defaultNow | |
| updatedAt | timestamp+tz | defaultNow | |

**plan_status enum** (varchar values):
- `DRAFT`
- `PENDING_ACCOUNTING`
- `ACCOUNTING_APPROVED`
- `ACCOUNTING_REJECTED`

### 6. `import_plan_items`

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| id | uuid | PK defaultRandom | |
| planId | uuid | FK → import_plans.id NOT NULL | |
| productId | varchar(32) | FK → products.id NOT NULL | |
| supplierId | varchar(32) | FK → suppliers.id NOT NULL | |
| quantity | integer | NOT NULL > 0 | |
| expectedPrice | integer | | VND |
| notes | text | | |

Business rule: `(planId, productId, supplierId)` must be unique per plan item.
Validation: `productId` must exist in `supplier_products` for the given `supplierId`.

### 7. `import_requests`

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| id | uuid | PK defaultRandom | |
| requestCode | varchar(64) | UNIQUE NOT NULL | auto-generated: `YC-YYYYMM-NNNN` |
| planId | uuid | FK → import_plans.id UNIQUE NOT NULL | 1:1 with import_plan |
| status | varchar(64) | NOT NULL default `PENDING_WAREHOUSE_DIRECTOR` | |
| warehouseDirectorNote | text | | lý do từ chối |
| warehouseDirectorActorId | uuid | FK → users.id | |
| warehouseDirectorActedAt | timestamp+tz | | |
| createdAt | timestamp+tz | defaultNow | |
| updatedAt | timestamp+tz | defaultNow | |

**request_status enum**:
- `PENDING_WAREHOUSE_DIRECTOR`
- `WAREHOUSE_DIRECTOR_APPROVED`
- `WAREHOUSE_DIRECTOR_REJECTED`

### 8. `purchase_orders`

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| id | uuid | PK defaultRandom | |
| orderCode | varchar(64) | UNIQUE NOT NULL | auto-generated: `PO-YYYYMM-NNNN` |
| requestId | uuid | FK → import_requests.id UNIQUE NOT NULL | 1:1 |
| supplierId | varchar(32) | FK → suppliers.id NOT NULL | derived from plan items |
| status | varchar(64) | NOT NULL default `WAITING_PERIOD` | |
| sentAt | timestamp+tz | | when sent to supplier |
| cancelledAt | timestamp+tz | | |
| cancelReason | text | | |
| cancelActorId | uuid | FK → users.id | |
| notes | text | | |
| createdAt | timestamp+tz | defaultNow | |
| updatedAt | timestamp+tz | defaultNow | |

**order_status enum**:
- `WAITING_PERIOD`
- `SENT_TO_SUPPLIER`
- `SUPPLIER_CONFIRMED_AVAILABLE`
- `SUPPLIER_CONFIRMED_UNAVAILABLE`
- `CANCELLED`

### 9. `purchase_order_items`

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| id | uuid | PK defaultRandom | |
| orderId | uuid | FK → purchase_orders.id NOT NULL | |
| productId | varchar(32) | FK → products.id NOT NULL | |
| quantity | integer | NOT NULL | |
| unitPrice | integer | NOT NULL | VND |
| subtotal | integer | NOT NULL | quantity × unitPrice |

### 10. `supplier_responses`

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| id | uuid | PK defaultRandom | |
| orderId | uuid | FK → purchase_orders.id UNIQUE NOT NULL | one response per order |
| hasStock | boolean | NOT NULL | true = có hàng, false = không có hàng |
| responseNote | text | | |
| respondedAt | timestamp+tz | defaultNow | |
| respondedBy | uuid | FK → users.id NOT NULL | |

### 11. `status_history`

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| id | uuid | PK defaultRandom | |
| entityType | varchar(32) | NOT NULL | `import_plan` / `import_request` / `purchase_order` |
| entityId | uuid | NOT NULL | |
| actorId | uuid | FK → users.id | null = system |
| actorRole | varchar(64) | | role at time of action |
| action | varchar(64) | NOT NULL | human-readable action key |
| fromStatus | varchar(64) | | |
| toStatus | varchar(64) | NOT NULL | |
| reason | text | | lý do từ chối / hủy |
| createdAt | timestamp+tz | defaultNow | |

Index: `(entityType, entityId, createdAt DESC)`

---

## State Transitions

### Import Plan

```
DRAFT → PENDING_ACCOUNTING      (QUALITY_STAFF: submit)
PENDING_ACCOUNTING → ACCOUNTING_APPROVED  (ACCOUNTING_STAFF: approve)
PENDING_ACCOUNTING → ACCOUNTING_REJECTED  (ACCOUNTING_STAFF: reject + reason)
```

Side-effect on `ACCOUNTING_APPROVED`: system auto-creates `import_request` with status `PENDING_WAREHOUSE_DIRECTOR`.

### Import Request

```
PENDING_WAREHOUSE_DIRECTOR → WAREHOUSE_DIRECTOR_APPROVED  (WAREHOUSE_DIRECTOR: approve)
PENDING_WAREHOUSE_DIRECTOR → WAREHOUSE_DIRECTOR_REJECTED  (WAREHOUSE_DIRECTOR: reject + reason)
```

Side-effect on `WAREHOUSE_DIRECTOR_APPROVED`: system creates `purchase_order` with status `WAITING_PERIOD` (if not already created). Scheduler checks condition daily.

### Purchase Order

```
WAITING_PERIOD → SENT_TO_SUPPLIER           (SYSTEM: scheduler, when plan.expectedDate ≤ now AND request=APPROVED AND plan=APPROVED)
SENT_TO_SUPPLIER → SUPPLIER_CONFIRMED_AVAILABLE    (ACCOUNTING_STAFF or SUPPLIER_PORTAL: record response)
SENT_TO_SUPPLIER → SUPPLIER_CONFIRMED_UNAVAILABLE  (ACCOUNTING_STAFF or SUPPLIER_PORTAL: record response)
SUPPLIER_CONFIRMED_UNAVAILABLE → CANCELLED          (ACCOUNTING_STAFF: cancel + reason)
```

Security rule: When actor is `supplier_portal`, service MUST verify `purchase_order.supplierId === actor.supplierId` before allowing response.

---

## Seed Data Summary

- 15 products (prod-001 → prod-015)
- 5 suppliers (sup-001 → sup-005)
- 3 warehouses (wh-001 → wh-003)
- 17 supplier_product mappings (per spec)
- 5 supplier_portal users (one per supplier) 🆕: `ncc_luongthuc`, `ncc_giavi`, `ncc_thucpham`, `ncc_nongsản`, `ncc_haisan` — password: `Ncc@123456`
