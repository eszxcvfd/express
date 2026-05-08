# Data Model: Nhập Kho (Warehouse Receiving)

**Feature**: 004-warehouse-receiving  
**Date**: 2026-05-08

---

## 1. New Entities

### 1.1 `storage_locations` — Vị trí lưu kho

Physical storage locations pre-defined inside each warehouse.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `varchar(32)` PK | e.g. `loc-ktt-a1-1` |
| `warehouse_id` | `varchar(32)` FK → `warehouses.id` | Not null |
| `code` | `varchar(32)` UNIQUE | e.g. `A1-1` |
| `description` | `text` | Human label e.g. "Dãy A, Kệ 1, Tầng 1" |
| `status` | `varchar(16)` | `active` / `inactive`, default `active` |
| `created_at` | `timestamp with tz` | defaultNow |

**Unique index**: `(warehouse_id, code)`

---

### 1.2 `goods_receipts` — Phiếu nhập kho

One Goods Receipt document per Purchase Order (1:1).

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | defaultRandom |
| `receipt_code` | `varchar(64)` UNIQUE | Auto-generated: `GR-YYYYMM-NNNN` |
| `purchase_order_id` | `uuid` FK → `purchase_orders.id` UNIQUE | 1:1 guard |
| `warehouse_id` | `varchar(32)` FK → `warehouses.id` | Destination warehouse |
| `status` | `varchar(64)` | See state machine below |
| `received_at` | `timestamp with tz` | When QC recorded arrival |
| `receiver_name` | `varchar(256)` | Person who physically received goods |
| `inspection_result` | `jsonb` | `{ exterior, quantity_delivery, quantity_po, quality, mfg_date, exp_date, packaging }` |
| `defect_description` | `text` | Filled when `HAS_DEFECTS` |
| `defect_actor_id` | `uuid` FK → `users.id` | Director who handled defect |
| `defect_acted_at` | `timestamp with tz` | |
| `signed_by_id` | `uuid` FK → `users.id` | QC who signed |
| `signed_at` | `timestamp with tz` | |
| `created_by_id` | `uuid` FK → `users.id` | QC who created GR |
| `created_at` | `timestamp with tz` | defaultNow |
| `updated_at` | `timestamp with tz` | defaultNow |

**Status machine**:
```
WAITING_RECEIVING
  → UNDER_INSPECTION
  → INSPECTION_PASSED | HAS_DEFECTS
  → PROCESSING_WITH_SUPPLIER       (from HAS_DEFECTS)
  → SIGNED                         (from INSPECTION_PASSED)
  → GR_CREATED                     (from SIGNED)
  → LABELS_PRINTED                 (from GR_CREATED)
  → PENDING_WAREHOUSE_IN           (from LABELS_PRINTED)
  → WAREHOUSING                    (from PENDING_WAREHOUSE_IN)
  → COMPLETED                      (from WAREHOUSING)
```

---

### 1.3 `goods_receipt_items` — Dòng hàng hóa trong phiếu nhập kho

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | |
| `receipt_id` | `uuid` FK → `goods_receipts.id` | Not null |
| `product_id` | `varchar(32)` FK → `products.id` | Not null |
| `expected_quantity` | `integer` | From PO item |
| `actual_quantity` | `integer` | Confirmed actual quantity |
| `planned_location_id` | `varchar(32)` FK → `storage_locations.id` | Assigned by QC |
| `actual_location_id` | `varchar(32)` FK → `storage_locations.id` | Confirmed by operator (may differ) |
| `mfg_date` | `timestamp with tz` | Nullable |
| `exp_date` | `timestamp with tz` | Nullable |

**Unique index**: `(receipt_id, product_id)` — one line per product per GR

---

### 1.4 `packages` — Kiện hàng / Pallet

Each physical package unit within a GR.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | |
| `package_code` | `varchar(64)` UNIQUE | Auto-generated: `PKG-{receipt_code}-NNN` |
| `receipt_id` | `uuid` FK → `goods_receipts.id` | |
| `receipt_item_id` | `uuid` FK → `goods_receipt_items.id` | |
| `product_id` | `varchar(32)` FK → `products.id` | |
| `quantity` | `integer` | Quantity in this package |
| `location_id` | `varchar(32)` FK → `storage_locations.id` | |
| `label_printed` | `boolean` | default false |
| `created_at` | `timestamp with tz` | |

---

### 1.5 `inventory` — Tồn kho theo kho

Warehouse-level aggregate stock. Upserted on GR completion.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | |
| `warehouse_id` | `varchar(32)` FK → `warehouses.id` | |
| `product_id` | `varchar(32)` FK → `products.id` | |
| `quantity` | `integer` | Current stock, ≥ 0 |
| `updated_at` | `timestamp with tz` | |

**Unique index**: `(warehouse_id, product_id)`

---

### 1.6 `inventory_locations` — Tồn kho theo vị trí

Location-level stock. Upserted on GR completion.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | |
| `location_id` | `varchar(32)` FK → `storage_locations.id` | |
| `product_id` | `varchar(32)` FK → `products.id` | |
| `quantity` | `integer` | Current stock at this location |
| `updated_at` | `timestamp with tz` | |

**Unique index**: `(location_id, product_id)`

---

### 1.7 `inventory_movements` — Lịch sử biến động tồn kho

Immutable append-only log.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` PK | |
| `warehouse_id` | `varchar(32)` FK → `warehouses.id` | |
| `location_id` | `varchar(32)` FK → `storage_locations.id` | |
| `product_id` | `varchar(32)` FK → `products.id` | |
| `movement_type` | `varchar(32)` | `GOODS_RECEIPT` (this phase) |
| `quantity_delta` | `integer` | +N for receive, -N for issue |
| `quantity_before` | `integer` | Snapshot before |
| `quantity_after` | `integer` | Snapshot after |
| `reference_id` | `uuid` | `goods_receipts.id` |
| `reference_type` | `varchar(32)` | `goods_receipt` |
| `actor_id` | `uuid` FK → `users.id` | |
| `notes` | `text` | |
| `created_at` | `timestamp with tz` | defaultNow |

---

## 2. Modified Entities

### 2.1 `purchase_orders` — New status value

Add `WAITING_RECEIVING` to `PURCHASE_ORDER_STATUSES` enum in `packages/shared/src/schemas/purchase-order.ts`.

When GR is created, PO status transitions: `SUPPLIER_CONFIRMED_AVAILABLE` → `WAITING_RECEIVING`.  
When GR is `COMPLETED`, PO may be marked `RECEIVED` (add `RECEIVED` to PO statuses).

### 2.2 `products` — No schema change

`products` table already has `id, name, sku, category, unit, price`. No structural change needed. When auto-creating a product from GR item, `category='Chưa phân loại'`, `price=0`.

---

## 3. Entity Relationship Summary

```
purchase_orders (1) ─── (1) goods_receipts
                              │
                              ├── (M) goods_receipt_items
                              │         └── (M) packages
                              └── status_history (entity_type='goods_receipt')

goods_receipt_items (M) ─── (1) storage_locations (planned + actual)
inventory (M) ─── (1) warehouses + (1) products
inventory_locations (M) ─── (1) storage_locations + (1) products
inventory_movements (M) ─── (1) goods_receipts (reference)
```

---

## 4. Validation Rules

| Field | Rule |
|-------|------|
| `receiver_name` | Required when transitioning to `UNDER_INSPECTION` |
| `received_at` | Required, ≤ now |
| `defect_description` | Required (min 10 chars) when marking `HAS_DEFECTS` |
| `actual_quantity` | > 0; warn if > `expected_quantity` (FR-013) |
| `planned_location_id` | Must reference active location in same warehouse |
| `receipt_code` | Auto-generated, unique, format `GR-YYYYMM-NNNN` |
| `package_code` | Auto-generated, format `PKG-{receipt_code}-NNN` |
| Duplicate GR per PO | Rejected at DB + service level |

---

## 5. GR Status → `document_statuses` Seed

New entries required in `documentStatuses` table:

| Code | Vietnamese Label | Badge Color |
|------|-----------------|-------------|
| `WAITING_RECEIVING` | Chờ tiếp nhận hàng | `#7c3aed` (violet) |
| `UNDER_INSPECTION` | Đang kiểm tra hàng | `#0284c7` (blue) |
| `INSPECTION_PASSED` | Hàng đạt yêu cầu | `#16a34a` (green) |
| `HAS_DEFECTS` | Có sai sót | `#dc2626` (red) |
| `PROCESSING_WITH_SUPPLIER` | Đang xử lý với NCC | `#ea580c` (orange) |
| `SIGNED` | Đã ký nhận | `#16a34a` (green) |
| `GR_CREATED` | Đã tạo phiếu nhập kho | `#0d9488` (teal) |
| `LABELS_PRINTED` | Đã dán decal | `#0d9488` (teal) |
| `PENDING_WAREHOUSE_IN` | Chờ vận hành kho nhập kho | `#7c3aed` (violet) |
| `WAREHOUSING` | Đang nhập kho | `#0284c7` (blue) |
| `COMPLETED` | Hoàn thành | `#16a34a` (green) |
| `WAITING_PERIOD` | Chờ đến kỳ nhập hàng | `#4b5563` (gray) |
| `RECEIVED` | Đã nhận hàng | `#16a34a` (green) |
