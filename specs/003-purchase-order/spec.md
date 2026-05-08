# Feature Specification: Quy trình đặt hàng

**Feature Branch**: `003-purchase-order`  
**Created**: 2026-05-08  
**Updated**: 2026-05-09 — Bổ sung vai trò Nhà Cung Cấp (supplier_portal)  
**Status**: Updated  

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Tạo và gửi kế hoạch nhập hàng (Priority: P1)

Nhân viên Phòng Quản lý chất lượng (QUALITY_STAFF) lập kế hoạch nhập hàng với đầy đủ thông tin: hàng hóa cần nhập, số lượng, nhà cung cấp dự kiến, kho dự kiến nhập, ngày/kỳ nhập hàng, ghi chú. Kế hoạch được lưu nháp trước khi gửi cho Kế toán xác nhận.

**Why this priority**: Đây là bước khởi đầu của toàn bộ luồng. Nếu không tạo được kế hoạch thì không có gì để tiếp tục xử lý.

**Independent Test**: Có thể kiểm thử độc lập bằng cách QUALITY_STAFF tạo kế hoạch, lưu nháp, và gửi đi — xác nhận trạng thái chuyển sang "Chờ kế toán xác nhận".

**Acceptance Scenarios**:

1. **Given** QUALITY_STAFF đã đăng nhập, **When** điền đầy đủ thông tin kế hoạch và nhấn "Lưu nháp", **Then** kế hoạch được lưu với trạng thái "Nháp".
2. **Given** kế hoạch ở trạng thái "Nháp", **When** QUALITY_STAFF nhấn "Gửi kế toán xác nhận", **Then** trạng thái chuyển sang "Chờ kế toán xác nhận" và Kế toán thấy kế hoạch trong danh sách chờ.
3. **Given** QUALITY_STAFF muốn tạo kế hoạch, **When** thiếu các trường bắt buộc (hàng hóa, số lượng, NCC dự kiến, kho dự kiến, kỳ nhập hàng), **Then** hệ thống báo lỗi và không cho phép lưu/gửi.

---

### User Story 2 - Kế toán xác nhận hoặc từ chối kế hoạch (Priority: P1)

Nhân viên Phòng Kế toán (ACCOUNTING_STAFF) xem danh sách kế hoạch đang chờ xác nhận, xem chi tiết từng kế hoạch, sau đó xác nhận nếu hợp lệ hoặc từ chối kèm lý do nếu không hợp lệ.

**Why this priority**: Kế toán là cổng kiểm soát tài chính đầu tiên. Không có bước này thì phiếu yêu cầu không được tạo.

**Independent Test**: Có thể kiểm thử độc lập: ACCOUNTING_STAFF xác nhận một kế hoạch đã ở trạng thái "Chờ kế toán xác nhận" và hệ thống tự động tạo phiếu yêu cầu cho Giám đốc kho.

**Acceptance Scenarios**:

1. **Given** kế hoạch ở trạng thái "Chờ kế toán xác nhận", **When** ACCOUNTING_STAFF nhấn "Xác nhận", **Then** trạng thái chuyển sang "Kế toán đã xác nhận" và hệ thống tự động tạo phiếu yêu cầu nhập hàng.
2. **Given** kế hoạch ở trạng thái "Chờ kế toán xác nhận", **When** ACCOUNTING_STAFF nhập lý do và nhấn "Từ chối", **Then** trạng thái chuyển sang "Kế toán từ chối" và lý do từ chối được lưu lại.
3. **Given** kế hoạch bị từ chối, **When** QUALITY_STAFF xem chi tiết, **Then** họ thấy được lý do từ chối của Kế toán.

---

### User Story 3 - Giám đốc kho xác nhận hoặc từ chối phiếu yêu cầu (Priority: P1)

Giám đốc kho (WAREHOUSE_DIRECTOR) nhận phiếu yêu cầu nhập hàng do hệ thống tự động tạo sau khi Kế toán xác nhận. Giám đốc kho có thể xác nhận bất cứ lúc nào (không cần chờ đến kỳ nhập hàng) hoặc từ chối kèm lý do.

**Why this priority**: Đây là bước phê duyệt kho vật lý. Thiếu bước này thì không có cơ sở gửi đơn cho NCC.

**Independent Test**: Có thể kiểm thử: WAREHOUSE_DIRECTOR xác nhận phiếu yêu cầu ở trạng thái "Chờ Giám đốc kho xác nhận" — trạng thái chuyển sang "Giám đốc kho đã xác nhận".

**Acceptance Scenarios**:

1. **Given** phiếu yêu cầu ở trạng thái "Chờ Giám đốc kho xác nhận", **When** WAREHOUSE_DIRECTOR nhấn "Xác nhận", **Then** trạng thái chuyển sang "Giám đốc kho đã xác nhận".
2. **Given** phiếu yêu cầu ở trạng thái "Chờ Giám đốc kho xác nhận", **When** WAREHOUSE_DIRECTOR nhập lý do và nhấn "Từ chối", **Then** trạng thái chuyển sang "Giám đốc kho từ chối" và lý do được lưu lại.
3. **Given** Kế toán vừa xác nhận kế hoạch (chưa đến kỳ nhập hàng), **When** WAREHOUSE_DIRECTOR đăng nhập, **Then** họ thấy phiếu yêu cầu và có thể xác nhận ngay.

---

### User Story 4 - Hệ thống gửi đơn đặt hàng cho nhà cung cấp khi đến kỳ (Priority: P2)

Khi cả Kế toán và Giám đốc kho đều đã xác nhận, hệ thống tự động gửi đơn đặt hàng cho nhà cung cấp vào đúng kỳ nhập hàng đã lên kế hoạch. Thời gian gửi được lưu lại.

**Why this priority**: Đây là đầu ra chính của Phase 3. Không tự động gửi thì toàn bộ quy trình duyệt trở nên vô nghĩa.

**Independent Test**: Có thể kiểm thử bằng cách đặt kỳ nhập hàng trong quá khứ (hoặc kích hoạt thủ công trong môi trường test) — hệ thống gửi đơn và trạng thái chuyển sang "Đã gửi NCC".

**Acceptance Scenarios**:

1. **Given** Kế toán đã xác nhận VÀ Giám đốc kho đã xác nhận VÀ đã đến kỳ nhập hàng, **When** hệ thống chạy kiểm tra kỳ nhập hàng, **Then** đơn đặt hàng được gửi đến NCC và trạng thái chuyển sang "Đã gửi NCC" kèm thời gian gửi.
2. **Given** Kế toán đã xác nhận nhưng Giám đốc kho chưa xác nhận dù đã đến kỳ, **When** hệ thống chạy kiểm tra, **Then** đơn KHÔNG được gửi cho NCC.
3. **Given** Giám đốc kho đã xác nhận nhưng chưa đến kỳ nhập hàng, **When** hệ thống chạy kiểm tra, **Then** đơn KHÔNG được gửi cho NCC.

---

### User Story 5 - Ghi nhận phản hồi từ nhà cung cấp (Priority: P2)

Sau khi đơn được gửi cho NCC, Kế toán (hoặc người được phân quyền) ghi nhận phản hồi: NCC có hàng hoặc NCC không có hàng. Thời gian phản hồi và ghi chú được lưu lại.

**Why this priority**: Phản hồi của NCC xác định bước tiếp theo — tiếp tục hay hủy đơn.

**Independent Test**: Có thể kiểm thử: ACCOUNTING_STAFF cập nhật phản hồi NCC cho đơn ở trạng thái "Đã gửi NCC" — trạng thái thay đổi tương ứng.

**Acceptance Scenarios**:

1. **Given** đơn ở trạng thái "Đã gửi NCC", **When** ACCOUNTING_STAFF chọn "NCC có hàng", **Then** trạng thái chuyển sang "NCC xác nhận có hàng" kèm thời gian phản hồi.
2. **Given** đơn ở trạng thái "Đã gửi NCC", **When** ACCOUNTING_STAFF chọn "NCC không có hàng" (có thể kèm ghi chú), **Then** trạng thái chuyển sang "NCC không có hàng" kèm thời gian phản hồi.

---

### User Story 5B - Nhà cung cấp đăng nhập và tự xác nhận đơn hàng (Priority: P2) 🆕

Nhà cung cấp (SUPPLIER_PORTAL) đăng nhập bằng tài khoản do admin cấp, xem danh sách đơn hàng đang chờ phản hồi của mình, và tự xác nhận có hàng hoặc không có hàng trực tiếp trên hệ thống.

**Why this priority**: Cho phép NCC tự phản hồi giảm gánh nặng cho kế toán, tăng tính minh bạch và giảm sai sót khi kế toán nhập thay.

**Independent Test**: Có thể kiểm thử: tạo user `supplier_portal` liên kết với `sup-001`, đăng nhập, thấy đúng đơn hàng của `sup-001` ở trạng thái `SENT_TO_SUPPLIER`, xác nhận có hàng — trạng thái chuyển sang `SUPPLIER_CONFIRMED_AVAILABLE`.

**Acceptance Scenarios**:

1. **Given** user `supplier_portal` đăng nhập, **When** truy cập danh sách đơn hàng, **Then** chỉ thấy đơn hàng thuộc NCC của mình (filter theo `supplierId`), không thấy đơn hàng NCC khác.
2. **Given** đơn ở trạng thái "Đã gửi NCC" thuộc NCC của user, **When** user `supplier_portal` xác nhận "Có hàng", **Then** trạng thái chuyển sang "NCC xác nhận có hàng", `respondedBy` là id user NCC.
3. **Given** đơn ở trạng thái "Đã gửi NCC" thuộc NCC của user, **When** user `supplier_portal` xác nhận "Không có hàng", **Then** trạng thái chuyển sang "NCC không có hàng".
4. **Given** user `supplier_portal` của NCC A, **When** cố gọi API record-response cho đơn hàng của NCC B, **Then** hệ thống trả về lỗi 403.
5. **Given** admin tạo tài khoản `supplier_portal` và liên kết `supplierId`, **When** user đăng nhập, **Then** JWT token chứa đúng role `supplier_portal`.

---

### User Story 6 - Kế toán hủy đơn khi NCC không có hàng (Priority: P2)

Khi NCC không có hàng, Kế toán xem danh sách các đơn đó và thực hiện hủy đơn kèm lý do. Lịch sử hủy được lưu lại.

**Why this priority**: Đây là kết thúc luồng nhánh khi NCC không đáp ứng được — cần ghi nhận rõ ràng để truy vết.

**Independent Test**: Có thể kiểm thử: ACCOUNTING_STAFF hủy đơn ở trạng thái "NCC không có hàng" — trạng thái chuyển sang "Đã hủy" kèm lý do và lịch sử.

**Acceptance Scenarios**:

1. **Given** đơn ở trạng thái "NCC không có hàng", **When** ACCOUNTING_STAFF nhập lý do và nhấn "Hủy đơn", **Then** trạng thái chuyển sang "Đã hủy" và lịch sử hủy được lưu (lý do, người hủy, thời gian).
2. **Given** ACCOUNTING_STAFF muốn hủy đơn, **When** không nhập lý do hủy, **Then** hệ thống không cho phép thực hiện hủy.

---

### Edge Cases

- Điều gì xảy ra nếu Giám đốc kho xác nhận phiếu sau khi kỳ nhập hàng đã qua? (Hệ thống nên gửi đơn ngay lập tức nếu Kế toán cũng đã xác nhận trước đó.)
- Điều gì xảy ra khi hai người dùng cùng vai trò cùng mở một phiếu yêu cầu để xác nhận/từ chối đồng thời?
- Nếu QUALITY_STAFF muốn sửa kế hoạch sau khi đã gửi cho Kế toán nhưng Kế toán chưa xử lý — có được thu hồi không?
- Điều gì xảy ra nếu kỳ nhập hàng được nhập sai (trong quá khứ) khi tạo kế hoạch?
- Nếu một kế hoạch bị Kế toán từ chối, QUALITY_STAFF có thể chỉnh sửa và gửi lại không?

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Hệ thống PHẢI cho phép QUALITY_STAFF tạo kế hoạch nhập hàng với các trường bắt buộc: hàng hóa, số lượng, nhà cung cấp dự kiến, kho dự kiến nhập, kỳ nhập hàng dự kiến.
- **FR-002**: Hệ thống PHẢI cho phép QUALITY_STAFF lưu kế hoạch ở trạng thái "Nháp" trước khi gửi đi.
- **FR-003**: Hệ thống PHẢI cho phép QUALITY_STAFF gửi kế hoạch từ trạng thái "Nháp" sang "Chờ kế toán xác nhận".
- **FR-004**: Hệ thống PHẢI hiển thị cho ACCOUNTING_STAFF danh sách kế hoạch đang ở trạng thái "Chờ kế toán xác nhận".
- **FR-005**: Hệ thống PHẢI cho phép ACCOUNTING_STAFF xác nhận kế hoạch, chuyển trạng thái sang "Kế toán đã xác nhận".
- **FR-006**: Hệ thống PHẢI cho phép ACCOUNTING_STAFF từ chối kế hoạch kèm lý do bắt buộc, chuyển trạng thái sang "Kế toán từ chối".
- **FR-007**: Hệ thống PHẢI tự động tạo phiếu yêu cầu nhập hàng ngay khi kế hoạch được Kế toán xác nhận.
- **FR-008**: Hệ thống PHẢI chuyển phiếu yêu cầu sang trạng thái "Chờ Giám đốc kho xác nhận" ngay sau khi tạo.
- **FR-009**: Hệ thống PHẢI cho phép WAREHOUSE_DIRECTOR xem và xác nhận phiếu yêu cầu bất cứ lúc nào sau khi Kế toán xác nhận (không phụ thuộc kỳ nhập hàng).
- **FR-010**: Hệ thống PHẢI cho phép WAREHOUSE_DIRECTOR từ chối phiếu yêu cầu kèm lý do bắt buộc.
- **FR-011**: Hệ thống PHẢI tự động gửi đơn đặt hàng cho NCC khi ĐỦ ba điều kiện: Kế toán đã xác nhận VÀ Giám đốc kho đã xác nhận VÀ đã đến kỳ nhập hàng.
- **FR-012**: Hệ thống PHẢI lưu thời gian gửi đơn cho NCC sau khi gửi thành công.
- **FR-013**: Hệ thống PHẢI cho phép ACCOUNTING_STAFF hoặc SUPPLIER_PORTAL ghi nhận phản hồi (có hàng / không có hàng) kèm thời gian và ghi chú tùy chọn.
- **FR-014**: Hệ thống PHẢI cho phép ACCOUNTING_STAFF hủy đơn với lý do bắt buộc khi NCC không có hàng, chuyển trạng thái sang "Đã hủy".
- **FR-015**: Hệ thống PHẢI lưu đầy đủ lịch sử hủy (người hủy, thời gian hủy, lý do hủy).
- **FR-016**: Hệ thống PHẢI kiểm soát quyền truy cập theo vai trò: QUALITY_STAFF chỉ thao tác kế hoạch của chính họ; ACCOUNTING_STAFF thao tác xác nhận/từ chối/phản hồi NCC/hủy đơn; WAREHOUSE_DIRECTOR thao tác phiếu yêu cầu; SUPPLIER_PORTAL chỉ xem và phản hồi đơn hàng của NCC mình; SYSTEM_ADMIN không xử lý nghiệp vụ.
- **FR-017**: Hệ thống PHẢI hiển thị toàn bộ lịch sử trạng thái của mỗi kế hoạch/phiếu yêu cầu (ai làm gì, lúc nào, lý do nếu có).
- **FR-018**: Kế hoạch bị Kế toán từ chối (trạng thái `ACCOUNTING_REJECTED`) KHÔNG thể chỉnh sửa hay gửi lại. QUALITY_STAFF phải tạo kế hoạch mới nếu muốn tiếp tục. Hệ thống PHẢI trả về lỗi 400 nếu cố gắng gửi kế hoạch không ở trạng thái `DRAFT`.
- **FR-019**: Kỳ nhập hàng dự kiến (`expectedDate`) khi tạo kế hoạch PHẢI là ngày hôm nay hoặc trong tương lai. Hệ thống PHẢI trả về lỗi validation nếu `expectedDate` < ngày hiện tại.
- **FR-020** 🆕: Hệ thống PHẢI hỗ trợ role `supplier_portal` — NCC đăng nhập bằng tài khoản được cấp và tự xác nhận đơn hàng của mình.
- **FR-021** 🆕: Bảng `users` PHẢI có cột `supplierId` để liên kết user `supplier_portal` với NCC tương ứng.
- **FR-022** 🆕: Khi user `supplier_portal` gọi API, hệ thống PHẢI áp dụng data isolation theo `supplierId` của user:
  - `GET /purchase-orders` (list): tự động filter — chỉ trả về đơn thuộc NCC của user (200, có thể 0 results); KHÔNG trả về 403.
  - `GET /purchase-orders/:id` (detail): nếu đơn thuộc NCC khác → 403 Forbidden.
  - `POST /purchase-orders/:id/record-response`: nếu đơn thuộc NCC khác → 403 Forbidden.
  - User `supplier_portal` không thể bypass isolation bằng query param `supplierId` — param bị bỏ qua và thay bằng `user.supplierId` từ JWT.
- **FR-023** 🆕: Admin PHẢI có thể tạo và quản lý tài khoản `supplier_portal` với trường `supplierId` bắt buộc khi role là `supplier_portal`.

### Key Entities

- **Kế hoạch nhập hàng** (Import Plan): Tài liệu do QUALITY_STAFF tạo, chứa thông tin hàng hóa, số lượng, NCC dự kiến, kho dự kiến, kỳ nhập hàng, ghi chú. Đây là điểm khởi đầu của luồng.
- **Phiếu yêu cầu nhập hàng** (Import Request): Tài liệu được hệ thống tự động tạo từ kế hoạch đã được Kế toán xác nhận, dùng để WAREHOUSE_DIRECTOR phê duyệt.
- **Đơn đặt hàng** (Purchase Order): Tài liệu được gửi cho NCC, phát sinh từ phiếu yêu cầu khi đủ điều kiện (2 bên duyệt + đến kỳ).
- **Nhà cung cấp** (Supplier): Đơn vị cung cấp hàng hóa, nhận đơn đặt hàng và phản hồi.
- **Tài khoản NCC** (Supplier Portal User) 🆕: User với role `supplier_portal` liên kết 1-1 với một Supplier qua `supplierId`. Có thể đăng nhập và tự xác nhận đơn hàng.
- **Trạng thái quy trình** (Workflow Status): Tập hợp các trạng thái xác định vị trí của kế hoạch/phiếu/đơn trong luồng xử lý.
- **Lịch sử thay đổi trạng thái** (Status History): Bản ghi mỗi lần trạng thái thay đổi gồm actor, timestamp, lý do (nếu có).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Nhân viên QUALITY_STAFF hoàn thành việc tạo và gửi một kế hoạch nhập hàng trong vòng dưới 5 phút.
- **SC-002**: Toàn bộ luồng từ khi QUALITY_STAFF gửi kế hoạch đến khi hệ thống gửi đơn cho NCC được thực hiện đúng thứ tự, không cần can thiệp thủ công ngoài các bước xác nhận đã định.
- **SC-003**: 100% đơn đặt hàng chỉ được gửi cho NCC khi đủ cả ba điều kiện (Kế toán xác nhận + Giám đốc kho xác nhận + đến kỳ nhập hàng).
- **SC-004**: 100% hành động từ chối (Kế toán từ chối, Giám đốc kho từ chối, Kế toán hủy đơn) đều bắt buộc có lý do được lưu lại.
- **SC-005**: Mỗi kế hoạch/phiếu/đơn đều có lịch sử trạng thái đầy đủ, cho phép truy vết ai làm gì và khi nào.
- **SC-006**: Chỉ đúng vai trò được phân quyền mới thực hiện được từng thao tác trong luồng — không có trường hợp người dùng sai vai trò thực hiện được thao tác không thuộc quyền.
- **SC-007**: Hệ thống tự động gửi đơn cho NCC trong vòng tối đa 15 phút sau khi đủ điều kiện (cả ba điều kiện đều thỏa mãn).

## Assumptions

- Phase 1 và Phase 2 đã hoàn thành: hệ thống đã có dữ liệu hàng hóa, danh mục NCC, danh sách kho, và hệ thống xác thực/phân quyền theo vai trò hoạt động ổn định.
- "Gửi đơn cho NCC" trong Phase 3 là thao tác ghi nhận trong hệ thống (lưu trạng thái, timestamp). Kênh liên lạc thực tế với NCC (email, API tích hợp) nằm ngoài phạm vi Phase 3.
- Kỳ nhập hàng được xác định tại thời điểm tạo kế hoạch và không thay đổi sau khi gửi cho Kế toán.
- Mỗi kế hoạch nhập hàng tương ứng với một đơn đặt hàng — không có trường hợp gộp nhiều kế hoạch thành một đơn.
- Hệ thống có cơ chế chạy định kỳ (scheduler) để kiểm tra các đơn đủ điều kiện gửi NCC. Tần suất kiểm tra tối thiểu mỗi 15 phút.
- QUALITY_STAFF không thể thu hồi kế hoạch sau khi đã gửi Kế toán (kể cả khi Kế toán chưa xử lý) — nếu cần thay đổi, luồng xử lý là Kế toán từ chối.
- SYSTEM_ADMIN không tham gia vào bất kỳ bước nghiệp vụ nào trong Phase 3 — chỉ quản lý tài khoản và quyền.
- Ghi chú (note) trong kế hoạch nhập hàng và phản hồi NCC là trường tùy chọn, không bắt buộc.
- 🆕 Mỗi NCC tối đa có một tài khoản `supplier_portal`. Một tài khoản chỉ được liên kết với một NCC (`supplierId` là bắt buộc với role `supplier_portal`).
- 🆕 Tài khoản `supplier_portal` do SYSTEM_ADMIN hoặc HR_MANAGER tạo và cấp — NCC không tự đăng ký.
- 🆕 Cả ACCOUNTING_STAFF và SUPPLIER_PORTAL đều có thể ghi nhận phản hồi — đây là backward compatible (kế toán vẫn có thể nhập thay NCC nếu cần).
