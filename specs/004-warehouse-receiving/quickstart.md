# Quickstart: Phát triển Feature 004 - Nhập Kho

## Tổng quan

Feature này thêm toàn bộ quy trình tiếp nhận và nhập kho hàng hóa sau khi đơn đặt hàng được nhà cung cấp xác nhận có hàng.

## Điều kiện tiên quyết

- Node.js LTS đã cài đặt
- PostgreSQL đang chạy (hoặc Neon HTTP endpoint)
- Đã chạy `pnpm install` tại root
- Đã chạy seed data cơ bản: `pnpm --filter api db:seed`
- Đã có dữ liệu Phase 3 (import plans, requests, purchase orders) từ `seed-import-workflow.ts`

## Dev Server

```bash
# From repo root:
pnpm --filter "*" --parallel dev
# API: http://localhost:3000
# Web: http://localhost:5173
```

## Cấu trúc thay đổi

```
apps/api/src/
├── db/
│   └── schema.ts                          [MODIFY] +7 new tables
├── services/
│   ├── goods-receipt.service.ts           [NEW]
│   └── inventory.service.ts              [NEW]
├── routes/
│   ├── goods-receipts.ts                  [NEW]
│   ├── storage-locations.ts              [NEW]
│   └── inventory.ts                      [NEW]
└── scripts/
    └── seed-warehouse-receiving.ts        [NEW] storage locations + demo GR

apps/web/src/
├── api/
│   ├── goodsReceipts.ts                  [NEW]
│   ├── storageLocations.ts               [NEW]
│   └── inventory.ts                      [NEW]
├── pages/
│   ├── GoodsReceiptListPage.tsx          [NEW] QC + operator list views
│   └── GoodsReceiptDetailPage.tsx        [NEW] detail + action buttons
├── components/
│   └── print/
│       └── GoodsReceiptLabelPrint.tsx    [NEW] @media print layout

packages/shared/src/schemas/
└── goods-receipt.ts                      [NEW] Zod schemas + TS types
```

## Quy trình kiểm tra end-to-end

1. Đăng nhập với user `quality_staff` (mật khẩu: `Password123!`)
2. Vào mục "Nhập Kho" trên sidebar
3. Tìm đơn đặt hàng có trạng thái `SUPPLIER_CONFIRMED_AVAILABLE`
4. Bấm "Tiếp nhận hàng" → nhập tên người nhận + thời gian
5. Thực hiện kiểm tra → chọn "Đạt" hoặc "Có sai sót"
6. Ký nhận → Tạo phiếu nhập kho → In decal → Hoàn thành kiểm tra
7. Đăng nhập với `warehouse_operator`
8. Vào danh sách phiếu "Chờ vận hành kho"
9. Xác nhận nhập kho → kiểm tra tồn kho được cập nhật

## Testing

```bash
# Unit tests (goods-receipt service):
pnpm --filter api test tests/unit/goods-receipt.service.test.ts

# Integration tests:
pnpm --filter api test tests/integration/goods-receipts.route.test.ts

# All tests:
pnpm --filter api test

# Coverage check (must be ≥ 80%):
pnpm --filter api test:coverage
```

## Thêm Storage Locations Seed

```bash
pnpm --filter api tsx src/scripts/seed-warehouse-receiving.ts
```

## Ghi chú quan trọng

- **Không dùng `db.transaction()`** — Neon HTTP driver không hỗ trợ. Dùng sequential inserts với pre-condition checks.
- **Tất cả text UI phải bằng tiếng Việt** — kiểm tra `vi.json` trước khi thêm text mới.
- **StatusBadge** cần được cập nhật để handle các status mới của GR.
- **Decal print**: dùng `window.print()` với CSS `@media print` — không cần PDF library.
