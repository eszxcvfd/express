# Research: Bổ sung vai trò Nhà Cung Cấp (Supplier Portal) vào Quy trình đặt hàng

**Branch**: `003-purchase-order` | **Updated**: 2026-05-09

---

## 1. Cơ chế xác thực và phân quyền hiện tại

**Decision**: Thêm role `supplier_portal` vào bảng `ROLE_PERMISSIONS` trong `rbac.ts` và cột `supplierId` vào bảng `users`.

**Rationale**:
- Hệ thống đã có bảng `users` với cột `role` (`varchar(64)`) — chỉ cần thêm giá trị mới `supplier_portal`.
- Bảng `suppliers` đã có `id varchar(32)` làm PK — dùng để liên kết với `users.supplierId`.
- JWT token đã trả về `role` khi login — supplier user có thể xác định quyền qua role.
- Cần thêm cột `supplierId varchar(32) FK → suppliers.id` vào bảng `users` để biết user này đại diện NCC nào.

**Alternatives considered**:
- Tạo bảng `supplier_users` riêng biệt: Phức tạp hơn, không cần thiết vì hệ thống auth đã dùng `users` làm single source of truth.
- Dùng `metadata` JSON field: Không type-safe, khó query.

---

## 2. Phạm vi quyền của Supplier Portal

**Decision**: Role `supplier_portal` chỉ được phép:
- `purchase-orders:view-own` — xem đơn hàng của NCC mình
- `purchase-orders:respond` — ghi nhận phản hồi (có/không có hàng)

**Rationale**:
- NCC không được xem đơn hàng của NCC khác (data isolation).
- NCC không được tạo, phê duyệt, hay hủy — chỉ phản hồi.
- Endpoint `GET /purchase-orders` cần filter theo `supplierId` của user khi role là `supplier_portal`.
- Endpoint `POST /purchase-orders/:id/record-response` cần cho phép cả `accounting_staff` và `supplier_portal`.

**Alternatives considered**:
- Tạo endpoint riêng `/supplier/purchase-orders`: Không cần thiết vì có thể tái sử dụng endpoint hiện tại với filter theo supplierId.

---

## 3. Luồng xác nhận đơn hàng từ phía NCC

**Decision**: Thêm User Story mới vào spec-003:

> **User Story 5B**: NCC đăng nhập vào hệ thống, xem danh sách đơn hàng đang chờ phản hồi của mình, và ghi nhận phản hồi trực tiếp.

Luồng:
1. Admin/HR tạo tài khoản `supplier_portal` cho NCC, liên kết với `supplierId`.
2. NCC đăng nhập bằng tài khoản.
3. NCC thấy danh sách đơn ở trạng thái `SENT_TO_SUPPLIER` thuộc về NCC mình.
4. NCC chọn đơn và nhấn "Xác nhận có hàng" hoặc "Không có hàng".
5. Hệ thống cập nhật trạng thái đơn và tạo `supplier_response`.

**Rationale**: Đây là yêu cầu nghiệp vụ thực tế — thay vì kế toán nhập phản hồi thay cho NCC, NCC tự vào hệ thống xác nhận, giảm sai sót và tăng minh bạch.

---

## 4. Tác động đến schema hiện tại

**Decision**: Thêm cột `supplierId` vào bảng `users` (nullable).

**Rationale**:
- Chỉ user có role `supplier_portal` mới cần `supplierId`.
- Internal users (admin, accounting, warehouse...) có `supplierId = null`.
- Migration: `ALTER TABLE users ADD COLUMN supplier_id varchar(32) REFERENCES suppliers(id)`.
- Drizzle schema: `supplierId: varchar('supplier_id', { length: 32 }).references(() => suppliers.id)`.

**Alternatives considered**:
- Profile table riêng: Quá phức tạp cho scope này.

---

## 5. Frontend — Trang Supplier Portal

**Decision**: Tạo trang `SupplierPortalPage.tsx` riêng trong `apps/web` cho NCC.

**Rationale**:
- NCC có UX khác internal users: không có sidebar phức tạp, chỉ cần xem đơn hàng của mình.
- Dùng lại `PurchaseOrderListPage` logic nhưng filtered.
- Có thể dùng route guard `requireRole(['supplier_portal'])`.

---

## 6. RBAC — Điều chỉnh quyền `record-response`

**Decision**: Cho phép cả `accounting_staff` VÀ `supplier_portal` gọi `POST /purchase-orders/:id/record-response`.

**Rationale**:
- Kế toán vẫn có thể nhập thay NCC (backward compatible).
- NCC tự nhập khi đã có tài khoản.
- Middleware check: nếu role là `supplier_portal`, xác minh đơn hàng thuộc về `users.supplierId`.

---

## 7. Seed data cho NCC user

**Decision**: Thêm 5 user `supplier_portal` vào seed data, mỗi user tương ứng 1 NCC.

| username | supplierId | fullName |
|----------|-----------|----------|
| ncc_luongthuc | sup-001 | NCC Lương Thực Miền Nam |
| ncc_giavi | sup-002 | NCC Gia Vị Việt |
| ncc_thucpham | sup-003 | NCC Thực Phẩm Sạch |
| ncc_nongsản | sup-004 | NCC Nông Sản Đồng Bằng |
| ncc_haisan | sup-005 | NCC Hải Sản Tươi |

Mật khẩu mặc định: `Ncc@123456` (buộc đổi lần đầu — ngoài scope hiện tại).
