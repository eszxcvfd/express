# Research: Nhập Kho (Warehouse Receiving)

**Feature**: 004-warehouse-receiving  
**Date**: 2026-05-08  
**Branch**: 003-purchase-order (current working branch)

---

## 1. Entry Point: PO → Receiving Handoff

**Decision**: The `goods_receipts` workflow starts from a `purchaseOrders` row in status `SUPPLIER_CONFIRMED_AVAILABLE`.

**Rationale**: The spec says "Đơn đặt hàng ở trạng thái chờ tiếp nhận hàng." The current PO statuses are `WAITING_PERIOD | SENT_TO_SUPPLIER | SUPPLIER_CONFIRMED_AVAILABLE | SUPPLIER_CONFIRMED_UNAVAILABLE | CANCELLED`. `SUPPLIER_CONFIRMED_AVAILABLE` is the natural handoff point — supplier confirmed stock exists and order was sent. A new status `WAITING_RECEIVING` will be added to the PO status enum when the scheduler/QC triggers receiving.

**Alternatives considered**:  
- Trigger directly from `SENT_TO_SUPPLIER` — rejected; supplier confirmation must precede delivery.
- Separate "delivery notification" entity — rejected; overcomplicates the flow, spec does not require it.

---

## 2. New Database Tables Required

**Decision**: 6 new tables in `schema.ts` + 2 new status enum extensions.

| Table | Purpose |
|-------|---------|
| `storage_locations` | Physical locations within a warehouse (row/shelf/level) |
| `goods_receipts` | Core GR document (Phiếu nhập kho), 1:1 with PO |
| `goods_receipt_items` | Line items (product + qty + actual location) |
| `packages` | Physical pallet/package units with unique codes |
| `inventory` | Current stock: (warehouse_id, product_id) → quantity |
| `inventory_locations` | Location-level stock: (location_id, product_id) → quantity |
| `inventory_movements` | Audit log of every stock change (immutable append) |

**Rationale**: Spec defines distinct entities: Phiếu nhập kho, Kiện hàng, Tồn kho (warehouse+location level), Lịch sử biến động. Each maps to one table. `storage_locations` is required since spec assumes locations pre-exist (Assumption) — must be seeded.

**Alternatives considered**:  
- Combine `inventory` and `inventory_locations` — rejected; spec explicitly requires "two levels."
- JSONB blob for GR items — rejected; violates normalization, makes querying items impossible.

---

## 3. GR Status Machine

**Decision**: GR document (`goods_receipts.status`) follows this state machine:

```
WAITING_RECEIVING
  → UNDER_INSPECTION        (QC ghi nhận hàng đến - FR-001/002/003)
  → INSPECTION_PASSED       (QC xác nhận đạt - FR-006)
  → HAS_DEFECTS             (QC phát hiện sai sót - FR-006/007)
  → PROCESSING_WITH_SUPPLIER (Giám đốc xử lý - FR-008)
  → SIGNED                  (QC ký nhận - FR-009)
  → GR_CREATED              (Tạo phiếu nhập kho - FR-010)
  → LABELS_PRINTED          (Dán decal - FR-016)
  → PENDING_WAREHOUSE_IN    (Chờ vận hành kho - FR-017)
  → WAREHOUSING             (Vận hành kho bắt đầu - FR-019)
  → COMPLETED               (Tồn kho cập nhật - FR-020/021/022)
```

**Note**: The `goods_receipts` table will use `purchaseOrderId` FK rather than `purchaseOrder` status column directly for GR — GR creation IS the status transition.

**Rationale**: Direct mapping from spec User Stories 1–6. Each status is testable independently (spec's Independent Test conditions).

**Alternatives considered**:  
- Merge `SIGNED` + `GR_CREATED` — rejected; spec explicitly separates ký nhận (step 3a) and tạo phiếu (step 3b).
- Store GR state on the PO — rejected; GR and PO are separate documents with different lifecycles.

---

## 4. RBAC Extensions Required

**Decision**: Extend `ROLE_PERMISSIONS` in `rbac.ts` with new permission tokens for three roles:

| Role | New permissions |
|------|----------------|
| `quality_management_staff` | `goods-receipts:create`, `goods-receipts:inspect`, `goods-receipts:sign`, `goods-receipts:label`, `goods-receipts:complete-inspection` |
| `warehouse_director` | `goods-receipts:handle-defects` |
| `warehouse_operator` | `goods-receipts:warehouse-in` |

**Rationale**: FR-025, FR-026, FR-027 mandate strict role separation across three distinct actor groups.

**Alternatives considered**:  
- Single `goods-receipts:*` wildcard for QC — rejected; spec gives warehouse_director only defect handling, not the full QC flow.

---

## 5. Storage Locations Seed Data

**Decision**: Seed `storage_locations` for each warehouse with sample rows (dãy A–C, kệ 1–5, tầng 1–3) in the existing `seed.ts`.

**Rationale**: Spec Assumption 3 states locations are pre-established. QC must be able to assign a location when creating GR — requires data to exist.

---

## 6. Decal / Label Print Strategy

**Decision**: Generate a printable HTML/CSS view (print-optimized React component) using `window.print()`. No PDF library required at this stage.

**Rationale**: Spec FR-015 says "ít nhất dạng PDF hoặc có thể in trực tiếp từ trình duyệt." Browser print satisfies the minimum requirement and avoids adding a PDF library dependency. A dedicated `GoodsReceiptLabelPrint.tsx` page can use `@media print` CSS to render label grid. This can be enhanced to PDF via `react-to-pdf` or similar in a polish task if needed.

**Alternatives considered**:  
- `jspdf` / `pdfmake` — deferred; adds 200+ KB bundle weight. Not required at P2 launch.
- Server-side PDF — rejected; requires puppeteer or similar, too heavy for Phase 1.

---

## 7. Inventory Update Strategy

**Decision**: Inventory update is performed as a synchronous operation inside the `confirmWarehouseIn` service function. No queue/background job needed.

**Rationale**: The operation is per-GR (bounded by the number of GR items, typically < 100). SC-002 requires completion within 5 minutes — synchronous is safe. Using a transaction ensures atomicity: if inventory update fails, the GR status does not advance.

**Note**: The project uses `neon-http` driver which does not support `db.transaction()`. Use the established pattern from Phase 3 services: sequential inserts with manual rollback guard (check preconditions before any writes).

**Alternatives considered**:  
- QStash background job for inventory update — rejected; adds latency and complexity; not required.
- PostgreSQL trigger — rejected; complicates migration and test setup.

---

## 8. Duplicate GR Guard

**Decision**: Enforce `UNIQUE` constraint on `goods_receipts.purchase_order_id` at database level + service-level pre-check with user-facing Vietnamese error.

**Rationale**: FR-012 requires the system to "ngăn tạo phiếu nhập kho trùng lặp." DB constraint is the hard safety net; service check provides clear error message.

---

## 9. Product Auto-Create / Link

**Decision**: During `confirmWarehouseIn`, if a GR item references a `productId` that doesn't exist in `products`, create the product record with minimal fields (id, name, sku, category='Chưa phân loại', unit, price=0). Staff can edit category later via a product management screen (out of scope here).

**Rationale**: FR-023 requires allowing new product creation with minimal info. FR-024 requires auto-link for existing products.

---

## 10. Quantity Overrun Warning

**Decision**: API returns HTTP 200 with `{ ok: true, warnings: ['QUANTITY_EXCEEDS_PO'] }` when GR item quantity > PO item quantity. Frontend shows a confirmation dialog. If user confirms, a second call with `{ force: true }` proceeds.

**Rationale**: FR-013 says "cảnh báo … yêu cầu xác nhận rõ ràng." Warning-then-confirm is the appropriate UX pattern.

---

## 11. Notification Strategy

**Decision**: Reuse existing `notification.service.ts` + `publisher.ts` pattern. When QC marks defects (`HAS_DEFECTS`), emit an event that creates a notification for all users with `warehouse_director` role.

**Rationale**: SC-006 requires notification within 1 minute. Existing notification system satisfies this.

---

## 12. New Shared Schema File

**Decision**: Add `packages/shared/src/schemas/goods-receipt.ts` for GR-specific Zod schemas and TypeScript types. Update `packages/shared/src/index.ts` to export it.

**Rationale**: Follows the established pattern from `purchase-order.ts`. Keeps API/web contracts synchronized.
