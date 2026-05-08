# Implementation Plan: Nhập Kho (Warehouse Receiving)

**Branch**: `004-warehouse-receiving` | **Date**: 2026-05-08 | **Spec**: [spec.md](./spec.md)  
**Input**: Feature specification from `/specs/004-warehouse-receiving/spec.md`

## Summary

Implement the complete warehouse goods receiving workflow (Quy trình nhập kho) covering 10 steps from supplier delivery to inventory synchronization. The feature adds 7 new database tables, 3 new API routers (goods-receipts, storage-locations, inventory), a new shared Zod schema package, RBAC extensions for three roles, and a React frontend with list/detail/action pages plus a browser-printable decal label component. Inventory is updated synchronously upon warehouse operator confirmation.

---

## Technical Context

**Language/Version**: TypeScript 5.x (API + Web)  
**Primary Dependencies**: Hono (API), React 18 + React Router, Drizzle ORM, Zod, i18next (Vietnamese UI), Vitest + Supertest (tests)  
**Storage**: PostgreSQL via Neon HTTP driver (`neon-http`) — no `db.transaction()` support  
**Testing**: Vitest (unit + integration), PGlite (in-memory DB for integration tests)  
**Target Platform**: Node.js LTS server + Vite web app (internal LAN office hardware)  
**Project Type**: Modular monolith web service + React SPA  
**Performance Goals**: List queries < 1s for 10k records; form validation < 500ms; inventory update synchronous but < 5s for any GR  
**Constraints**: No PDF library (browser print sufficient); no `db.transaction()`; all UI text Vietnamese  
**Scale/Scope**: ~500 concurrent GRs; warehouse operators and QC staff as primary users

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Pre-design Check | Post-design Check |
|-----------|-----------------|------------------|
| **I. Code Quality** | ✅ Following established patterns (service → route, status-history reuse, logStatusChange pattern). No duplicate logic. | ✅ `goods-receipt.service.ts` and `inventory.service.ts` are single-responsibility. `logStatusChange` from status-history shared service reused. |
| **II. Testing Standards** | ✅ TDD required — unit tests first, then integration tests per user story. Vietnamese domain data in fixtures. | ✅ 7 user stories → 7 integration tests (acceptance scenarios). Service-layer unit tests cover all status transitions. |
| **III. UX Consistency** | ✅ All text in Vietnamese. Using shared `StatusBadge`, `DataTable`, `PageHeader`, `FilterBar`, `Pagination` components. | ✅ New GR statuses added to `StatusBadge` switch. Sidebar updated with new module entry. No inline re-implementation of shared patterns. |
| **IV. Performance** | ✅ Inventory update synchronous (bounded by GR item count, typically < 100 rows). List endpoints use `limit`/`offset`. | ✅ `storage_locations`, `inventory`, `inventory_locations` tables indexed on FK pairs. List views use `DataTable` with server-side pagination. |

**Gate result: PASS** — No constitution violations.

---

## Project Structure

### Documentation (this feature)

```text
specs/004-warehouse-receiving/
├── plan.md              # This file
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/
│   └── api.md           # Phase 1 output
└── tasks.md             # Phase 2 output (/speckit.tasks command)
```

### Source Code

```text
packages/shared/src/schemas/
└── goods-receipt.ts     [NEW] Zod schemas + TypeScript types for GR domain

apps/api/src/
├── db/
│   └── schema.ts        [MODIFY] +7 tables: storage_locations, goods_receipts,
│                                  goods_receipt_items, packages, inventory,
│                                  inventory_locations, inventory_movements
├── services/
│   ├── goods-receipt.service.ts    [NEW] All GR business logic + status transitions
│   └── inventory.service.ts       [NEW] Inventory upsert + movement log
├── routes/
│   ├── goods-receipts.ts           [NEW] 10 action endpoints + list/detail
│   ├── storage-locations.ts        [NEW] GET /storage-locations
│   └── inventory.ts                [NEW] GET /inventory + /inventory/movements
├── scripts/
│   └── seed-warehouse-receiving.ts [NEW] Seed storage locations + demo GR data
└── index.ts             [MODIFY] Register 3 new routers

apps/api/tests/
├── unit/
│   └── goods-receipt.service.test.ts     [NEW] Status transition unit tests
└── integration/
    ├── goods-receipts.route.test.ts      [NEW] Full workflow integration tests
    └── inventory.route.test.ts           [NEW] Inventory query tests

apps/web/src/
├── api/
│   ├── goodsReceipts.ts            [NEW] API client functions
│   ├── storageLocations.ts         [NEW] Storage location fetch
│   └── inventory.ts                [NEW] Inventory + movements fetch
├── pages/
│   ├── GoodsReceiptListPage.tsx    [NEW] Tabbed list: QC view + Operator view
│   └── GoodsReceiptDetailPage.tsx  [NEW] Detail + all action buttons + label print
├── components/
│   ├── data/StatusBadge.tsx        [MODIFY] Add GR status cases
│   └── print/
│       └── GoodsReceiptLabelPrint.tsx  [NEW] @media print decal layout
├── router/index.tsx                [MODIFY] Add GR routes
├── components/layout/Sidebar.tsx   [MODIFY] Add "Nhập Kho" module entry
└── i18n/locales/vi.json            [MODIFY] Add GR-domain translation strings
```

**Structure Decision**: Web application (Option 2). Follows existing `apps/api` + `apps/web` + `packages/shared` monorepo layout established in Phase 1–3.

---

## Complexity Tracking

> No constitution violations to justify.

---

## Implementation Strategy

### Phase A: Foundation (Database + Shared Schema)

**Goal**: All new tables migrated, shared types available, seed data seeded.

1. Add 7 new tables to `apps/api/src/db/schema.ts`
2. Add `WAITING_RECEIVING` and `RECEIVED` to `PURCHASE_ORDER_STATUSES` in shared schema
3. Create `packages/shared/src/schemas/goods-receipt.ts` with Zod validation schemas + TypeScript types
4. Export from `packages/shared/src/index.ts`
5. Add GR status codes to `packages/shared/src/schemas/status.ts` (DOCUMENT_STATUSES)
6. Build shared package (`pnpm --filter shared build`)
7. Create `seed-warehouse-receiving.ts` — seed storage locations for all 3 warehouses + optional demo GR
8. Run seed

**Dependencies**: None (foundation for all other phases)  
**Risk**: Neon HTTP migration may require `db.execute(sql`...`)` for DDL instead of Drizzle `migrate()`. Verify bootstrap pattern from `db/index.ts`.

---

### Phase B: RBAC + Status Seeds

**Goal**: Permission checks enforce the three-role separation from FR-025/026/027.

1. Extend `ROLE_PERMISSIONS` in `rbac.ts` with new GR permission tokens for `quality_management_staff`, `warehouse_director`, `warehouse_operator`
2. Seed new `documentStatuses` rows (11 new codes) in `seed.ts` DOCUMENT_STATUSES map
3. Unit test RBAC: verify each role can/cannot call each action

**Dependencies**: Phase A (status codes defined in shared)

---

### Phase C: Service Layer (TDD)

**Goal**: All business logic functions with tests passing (Red → Green).

**Order**: Write unit tests first (fail), then implement services.

1. `goods-receipt.service.ts`:
   - `startReceiving(db, { purchaseOrderId, warehouseId, receivedAt, receiverName }, actorId)` → creates GR in `UNDER_INSPECTION`
   - `recordInspection(db, id, { result, inspectionResult, defectDescription? }, actorId)` → transitions to `INSPECTION_PASSED` or `HAS_DEFECTS`
   - `handleDefect(db, id, actorId)` → `PROCESSING_WITH_SUPPLIER`
   - `sign(db, id, actorId)` → `SIGNED`
   - `createGrDocument(db, id, { items, packages, force? }, actorId)` → `GR_CREATED`, quantity warning
   - `confirmLabels(db, id, actorId)` → `LABELS_PRINTED`
   - `completeInspection(db, id, actorId)` → `PENDING_WAREHOUSE_IN`
   - `startWarehousing(db, id, actorId)` → `WAREHOUSING`
   - `confirmWarehouseIn(db, id, { itemUpdates }, actorId)` → `COMPLETED` + calls inventory.service
   - `listReceipts({ status?, warehouseId?, purchaseOrderId?, limit, offset })` → paginated list
   - `getReceiptDetail(id)` → full detail with items + packages

2. `inventory.service.ts`:
   - `updateInventory(db, { receiptId, items, actorId })` — upserts `inventory`, `inventory_locations`, inserts `inventory_movements`

**Each function**: log status change via existing `status-history.service.ts` pattern.

**Quantity overrun logic**: if any `actualQuantity > expectedQuantity` and `force !== true`, return `{ warnings: ['QUANTITY_EXCEEDS_PO'] }` without writing.

**Product auto-create**: if `productId` not found in `products` table during `createGrDocument`, insert with minimal fields.

**Dependencies**: Phase A + B

---

### Phase D: API Routes

**Goal**: All REST endpoints connected to service layer, validated, RBAC-gated.

1. `goods-receipts.ts` router — 12 endpoints (see contracts/api.md)
2. `storage-locations.ts` router — 1 GET endpoint
3. `inventory.ts` router — 2 GET endpoints
4. Register all 3 routers in `apps/api/src/index.ts`
5. Integration tests: `goods-receipts.route.test.ts` covers all 6 user story acceptance scenarios
6. Integration tests: `inventory.route.test.ts` covers inventory query accuracy

**Dependencies**: Phase C

---

### Phase E: Frontend

**Goal**: QC and operator can complete the full workflow end-to-end in the browser.

1. `packages/shared` build available (from Phase A)
2. API client files: `goodsReceipts.ts`, `storageLocations.ts`, `inventory.ts`
3. Update `vi.json` with all new Vietnamese labels (GR statuses, action button text, form labels, error messages)
4. Update `StatusBadge.tsx` with GR status cases
5. `GoodsReceiptListPage.tsx`:
   - Two tabs: "Danh sách QC" (filtered for QC actions) and "Danh sách vận hành" (PENDING_WAREHOUSE_IN / WAREHOUSING)
   - Uses `DataTable`, `FilterBar`, `Pagination`, `StatusBadge`
   - Columns: mã phiếu, đơn đặt hàng, nhà cung cấp, kho, trạng thái, ngày tạo
6. `GoodsReceiptDetailPage.tsx`:
   - Header: GR code, status badge, PO link
   - Action buttons (shown/hidden by role + current status): "Ghi nhận hàng đến", "Kiểm tra hàng", "Ký nhận", "Tạo phiếu", "In decal", "Hoàn thành kiểm tra", "Bắt đầu nhập kho", "Xác nhận nhập kho"
   - Items table with actual quantity input (editable pre-confirmation)
   - Status history timeline (reuse `AuditTrail` component pattern)
7. `GoodsReceiptLabelPrint.tsx`:
   - Triggered by "In decal" button → opens print dialog
   - Grid of label cards, each: package code (large), product name, quantity+unit, location, GR code (barcode-friendly text)
   - `@media print` CSS hides navigation, shows only labels
8. Update `Sidebar.tsx` to add "Nhập Kho" module entry
9. Update `router/index.tsx` with new lazy-loaded routes:
   - `/goods-receipts` → `GoodsReceiptListPage`
   - `/goods-receipts/:id` → `GoodsReceiptDetailPage`

**Dependencies**: Phase D (API must be working)

---

### Phase F: Polish

**Goal**: Pass all 4 constitution gates.

1. **Coverage gate**: Run `pnpm --filter api test:coverage` — must be ≥ 80% business logic lines
2. **Vietnamese UI audit**: Review all new UI text; ensure 0 English strings on user-facing surfaces
3. **Performance validation**: 
   - List with 500+ GRs responds < 1s (test with seeded data)
   - Inventory update with 50 items completes < 5s
4. **Keyboard navigation**: Test Detail page action buttons navigable via keyboard
5. Fix any remaining issues found above
6. Final `pnpm tsc --noEmit` — 0 errors

**Dependencies**: Phase E

---

## Verification Plan

### Automated Tests

```bash
# Unit — goods receipt service (status transitions, quantity warning, product auto-create):
pnpm --filter api test tests/unit/goods-receipt.service.test.ts

# Unit — inventory service (upsert logic, movement log):
pnpm --filter api test tests/unit/inventory.service.test.ts

# Unit — RBAC (new permission tokens):
pnpm --filter api test tests/unit/rbac.test.ts

# Integration — GR route (full workflow: User Stories 1–6):
pnpm --filter api test tests/integration/goods-receipts.route.test.ts

# Integration — Inventory route:
pnpm --filter api test tests/integration/inventory.route.test.ts

# All:
pnpm --filter api test

# Coverage report:
pnpm --filter api test:coverage
```

### Manual Verification

- Log in as `quality_staff` → navigate Nhập Kho → verify full QC workflow completes without errors
- Log in as `warehouse_operator` → verify GR in PENDING_WAREHOUSE_IN visible → confirm warehouse-in → verify inventory updated
- Log in as `warehouse_director` → verify defect handling available
- Log in as `accounting_staff` → verify cannot access goods-receipt actions (403)
- Print decal → verify print dialog opens and labels render correctly
- Check `inventory` table directly after GR completion → quantities match GR items
