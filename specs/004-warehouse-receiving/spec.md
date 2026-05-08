# Feature Specification: Nhập Kho (Warehouse Receiving)

**Feature Branch**: `004-warehouse-receiving`  
**Created**: 2026-05-08  
**Status**: Draft  

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Tiếp nhận hàng từ nhà cung cấp (Priority: P1)

Nhân viên phòng Quản lý chất lượng ghi nhận hàng đã được giao đến khu vực tiếp nhận. Họ mở đơn đặt hàng đã gửi nhà cung cấp trước đó, ghi nhận thời gian và người tiếp nhận, sau đó chuyển đơn sang bước kiểm tra hàng hóa.

**Why this priority**: Đây là điểm khởi đầu của toàn bộ quy trình nhập kho. Không có bước này thì không thể thực hiện các bước tiếp theo.

**Independent Test**: Có thể kiểm tra bằng cách tạo một đơn đặt hàng, sau đó nhân viên QC ghi nhận hàng đến - kết quả là đơn chuyển sang trạng thái "Đang kiểm tra hàng".

**Acceptance Scenarios**:

1. **Given** một đơn đặt hàng ở trạng thái chờ tiếp nhận, **When** nhân viên QC ghi nhận hàng đến và nhập thời gian + tên người tiếp nhận, **Then** đơn chuyển sang trạng thái "Đang kiểm tra hàng" và lịch sử trạng thái được ghi lại.
2. **Given** nhân viên QC muốn tiếp nhận, **When** không có đơn đặt hàng nào ở trạng thái chờ tiếp nhận, **Then** hệ thống hiển thị danh sách rỗng và thông báo phù hợp.
3. **Given** đơn đặt hàng đang ở trạng thái khác (không phải chờ tiếp nhận), **When** nhân viên QC cố gắng tiếp nhận, **Then** hệ thống từ chối và hiển thị lỗi rõ ràng.

---

### User Story 2 - Kiểm tra hàng hóa và xử lý sai sót (Priority: P1)

Nhân viên QC kiểm tra ngoại quan, số lượng, chất lượng, ngày sản xuất, hạn sử dụng và tình trạng đóng gói của hàng hóa so với phiếu giao hàng và đơn đặt hàng. Nếu hàng có sai sót, ghi nhận và báo Ban Giám đốc xử lý.

**Why this priority**: Bước kiểm tra quyết định hàng có được nhập kho hay không. Đây là kiểm soát chất lượng cốt lõi.

**Independent Test**: Nhân viên QC có thể kiểm tra hàng và đánh dấu "có sai sót" - hệ thống ghi nhận mô tả lỗi và chuyển trạng thái chờ Ban Giám đốc xử lý.

**Acceptance Scenarios**:

1. **Given** đơn ở trạng thái "Đang kiểm tra hàng", **When** nhân viên QC xác nhận hàng đạt yêu cầu (đúng số lượng, chất lượng, đóng gói), **Then** đơn chuyển sang trạng thái "Hàng đạt yêu cầu".
2. **Given** đơn ở trạng thái "Đang kiểm tra hàng", **When** nhân viên QC phát hiện sai sót và nhập mô tả lỗi, **Then** đơn chuyển sang trạng thái "Có sai sót" và thông báo đến Ban Giám đốc kho.
3. **Given** đơn ở trạng thái "Có sai sót", **When** Ban Giám đốc tiếp nhận và bắt đầu xử lý với nhà cung cấp, **Then** trạng thái chuyển sang "Đang xử lý với NCC".
4. **Given** hàng có ngày sản xuất hoặc hạn sử dụng, **When** nhân viên QC nhập thông tin, **Then** hệ thống lưu trữ thông tin này gắn với kiện hàng.
5. **Given** đơn ở trạng thái "Đang xử lý với NCC", **When** Ban Giám đốc kho xác nhận kết quả xử lý, **Then** trạng thái chuyển sang "Hàng đạt yêu cầu" (nếu chấp nhận nhập) hoặc "Đã hủy" (nếu trả hàng).

---

### User Story 3 - Xác nhận hàng đạt, ký nhận và tạo phiếu nhập kho (Priority: P1)

Sau khi xác nhận hàng đạt yêu cầu, nhân viên QC ký nhận, ghi nhận ngày nhập, thông tin kiện hàng, xác định vị trí lưu kho dự kiến, xếp hàng lên pallet, và tạo phiếu nhập kho trên hệ thống gắn với đơn đặt hàng.

**Why this priority**: Phiếu nhập kho là chứng từ pháp lý và nghiệp vụ cốt lõi của phase này. Không có phiếu thì không thể cập nhật tồn kho.

**Independent Test**: Từ trạng thái "Hàng đạt yêu cầu", nhân viên QC tạo phiếu nhập kho với đầy đủ thông tin - hệ thống tạo mã phiếu tự động và liên kết với đơn đặt hàng.

**Acceptance Scenarios**:

1. **Given** đơn ở trạng thái "Hàng đạt yêu cầu", **When** nhân viên QC nhập thông tin ký nhận (ngày, người ký), **Then** trạng thái chuyển sang "Đã ký nhận".
2. **Given** trạng thái "Đã ký nhận", **When** nhân viên QC tạo phiếu nhập kho với danh sách hàng hóa, số lượng, vị trí lưu kho dự kiến, **Then** hệ thống tạo mã phiếu duy nhất, liên kết phiếu với đơn đặt hàng và trạng thái chuyển sang "Đã tạo phiếu nhập kho".
3. **Given** phiếu nhập kho đã được tạo, **When** nhân viên QC xem phiếu, **Then** phiếu hiển thị đầy đủ: mã phiếu, đơn đặt hàng liên quan, nhà cung cấp, kho nhập, vị trí lưu kho, danh sách hàng hóa, số lượng, người tạo, ngày tạo, trạng thái.
4. **Given** tạo phiếu mà thiếu thông tin bắt buộc, **When** nhân viên QC submit, **Then** hệ thống hiển thị lỗi cụ thể cho từng trường thiếu.

---

### User Story 4 - In và dán decal nhận diện kiện hàng (Priority: P2)

Nhân viên QC tạo decal cho từng kiện hàng chứa mã kiện, mã sản phẩm, tên, số lượng, vị trí lưu kho và mã phiếu nhập kho. In decal và dán lên pallet.

**Why this priority**: Decal là phương tiện truy xuất vật lý; thiếu decal thì vận hành kho không biết đặt hàng ở đâu, nhưng quy trình vẫn có thể test độc lập ở P2.

**Independent Test**: Từ phiếu nhập kho đã tạo, nhân viên QC tạo và in decal cho từng kiện - hệ thống sinh dữ liệu decal đúng và trạng thái chuyển sang "Đã dán decal".

**Acceptance Scenarios**:

1. **Given** phiếu nhập kho ở trạng thái "Đã tạo phiếu nhập kho", **When** nhân viên QC tạo decal cho các kiện hàng, **Then** hệ thống sinh thông tin decal đầy đủ (mã kiện, mã sản phẩm, tên sản phẩm, số lượng, vị trí lưu kho, mã phiếu).
2. **Given** decal đã được tạo, **When** nhân viên QC xác nhận đã in và dán decal, **Then** trạng thái chuyển sang "Đã dán decal".
3. **Given** phiếu có nhiều kiện hàng, **When** tạo decal, **Then** mỗi kiện hàng có decal riêng biệt với mã kiện duy nhất.

---

### User Story 5 - Hoàn thành kiểm tra và chuyển vận hành kho (Priority: P1)

Sau khi đã tạo phiếu và dán decal, nhân viên QC đánh dấu "Hoàn thành kiểm tra" và chuyển phiếu sang trạng thái chờ Vận hành kho.

**Why this priority**: Đây là điểm giao giữa bộ phận QC và Vận hành kho - cần rõ ràng để tránh hàng tồn đọng.

**Independent Test**: Nhân viên QC bấm "Hoàn thành kiểm tra" - phiếu xuất hiện trong danh sách chờ của Vận hành kho.

**Acceptance Scenarios**:

1. **Given** phiếu ở trạng thái "Đã dán decal", **When** nhân viên QC đánh dấu hoàn thành kiểm tra, **Then** trạng thái chuyển sang "Chờ vận hành kho nhập kho" và phiếu xuất hiện trong danh sách việc của nhân viên Vận hành kho.
2. **Given** nhân viên Vận hành kho xem danh sách, **When** lọc theo trạng thái "Chờ vận hành kho nhập kho", **Then** hiển thị đầy đủ các phiếu cần xử lý với thông tin kiện hàng và vị trí lưu kho chỉ định.

---

### User Story 6 - Vận hành kho nhập hàng vào vị trí và cập nhật tồn kho (Priority: P1)

Nhân viên Vận hành kho xem phiếu, đưa hàng vào đúng vị trí lưu kho, xác nhận hoàn thành. Hệ thống cập nhật tồn kho theo kho và theo vị trí, ghi lịch sử biến động.

**Why this priority**: Đây là bước cuối cùng - khi tồn kho được cập nhật thì phase nhập kho mới thực sự hoàn thành.

**Independent Test**: Nhân viên Vận hành xác nhận nhập kho - tồn kho tăng đúng số lượng, lịch sử biến động được ghi nhận gắn với phiếu nhập kho.

**Acceptance Scenarios**:

1. **Given** phiếu ở trạng thái "Chờ vận hành kho nhập kho", **When** nhân viên Vận hành bắt đầu nhập, **Then** trạng thái chuyển sang "Đang nhập kho".
2. **Given** nhân viên Vận hành đã đưa hàng vào đúng vị trí, **When** xác nhận hoàn thành, **Then** trạng thái chuyển sang "Đã nhập kho" → "Hoàn thành" và tồn kho được tăng đúng số lượng theo từng sản phẩm.
3. **Given** sản phẩm chưa tồn tại trong hệ thống, **When** xác nhận nhập kho, **Then** hệ thống tạo sản phẩm mới với tồn kho ban đầu và cho phép nhân viên gán danh mục/loại/nhóm hàng.
4. **Given** sản phẩm đã tồn tại, **When** xác nhận nhập kho, **Then** hệ thống tăng số lượng tồn kho hiện tại và ghi nhận lịch sử biến động.
5. **Given** nhập kho hoàn thành, **When** xem tồn kho, **Then** tồn kho được cập nhật theo kho (warehouse-level), theo vị trí lưu kho (location-level), và lịch sử biến động liên kết với mã phiếu nhập kho.

---

### Edge Cases

- Hàng đến nhưng không có đơn đặt hàng tương ứng trong hệ thống: hệ thống từ chối tiếp nhận và yêu cầu tạo đơn trước.
- Nhân viên QC ghi nhận sai sót rồi sau đó muốn hủy bỏ sai sót: chỉ Ban Giám đốc kho mới có quyền chuyển lại trạng thái.
- Số lượng nhập vượt quá số lượng trong đơn đặt hàng: hệ thống cảnh báo và yêu cầu xác nhận rõ ràng trước khi cho phép.
- Vị trí lưu kho đã có hàng khác: hệ thống cảnh báo nhưng cho phép nhập (nhiều sản phẩm có thể cùng vị trí).
- Nhân viên Vận hành xác nhận nhập kho nhưng vị trí thực tế khác vị trí chỉ định: cho phép chỉnh sửa vị trí trước khi xác nhận.
- Phiếu nhập kho bị tạo trùng cho cùng một đơn đặt hàng: hệ thống cảnh báo và ngăn tạo trùng.
- Sản phẩm mới chưa có đầy đủ thông tin danh mục: hệ thống cho phép tạo sản phẩm với thông tin tối thiểu và bổ sung sau.

## Requirements *(mandatory)*

### Functional Requirements

**Tiếp nhận hàng**

- **FR-001**: Hệ thống PHẢI cho phép nhân viên QC xem danh sách đơn đặt hàng đang ở trạng thái "Chờ tiếp nhận hàng".
- **FR-002**: Hệ thống PHẢI cho phép nhân viên QC ghi nhận thời gian tiếp nhận và người tiếp nhận hàng.
- **FR-003**: Hệ thống PHẢI tự động chuyển trạng thái đơn sang "Đang kiểm tra hàng" sau khi ghi nhận tiếp nhận.
- **FR-004**: Hệ thống PHẢI ghi lại lịch sử chuyển trạng thái kèm thời gian và người thực hiện cho mỗi bước.

**Kiểm tra hàng hóa**

- **FR-005**: Hệ thống PHẢI cho phép nhân viên QC ghi nhận kết quả kiểm tra: ngoại quan, số lượng theo phiếu giao hàng, số lượng theo đơn đặt hàng, chất lượng, ngày sản xuất (nếu có), hạn sử dụng (nếu có), tình trạng đóng gói.
- **FR-006**: Hệ thống PHẢI cho phép nhân viên QC xác nhận hàng đạt yêu cầu (chuyển sang "Hàng đạt yêu cầu") hoặc ghi nhận sai sót (chuyển sang "Có sai sót").
- **FR-007**: Khi ghi nhận sai sót, hệ thống PHẢI yêu cầu nhập mô tả lỗi và thông báo đến Ban Giám đốc kho.
- **FR-008**: Ban Giám đốc kho PHẢI có khả năng tiếp nhận và cập nhật trạng thái xử lý sai sót với nhà cung cấp.
- **FR-008b**: Hệ thống PHẢI cho phép Ban Giám đốc kho quyết định kết quả xử lý sai sót: chuyển trạng thái thành "Hàng đạt yêu cầu" để tiếp tục nhập kho, hoặc "Đã hủy" để hủy quy trình nhập.

**Ký nhận và tạo phiếu nhập kho**

- **FR-009**: Hệ thống PHẢI cho phép nhân viên QC ký nhận hàng (ghi ngày nhận, người ký) khi hàng đạt yêu cầu.
- **FR-010**: Hệ thống PHẢI cho phép nhân viên QC tạo phiếu nhập kho với các thông tin: mã phiếu (tự động), đơn đặt hàng liên quan, nhà cung cấp, kho nhập, vị trí lưu kho dự kiến, danh sách sản phẩm và số lượng, người tạo, ngày tạo.
- **FR-011**: Mỗi phiếu nhập kho PHẢI được liên kết với đúng một đơn đặt hàng.
- **FR-012**: Hệ thống PHẢI ngăn tạo phiếu nhập kho trùng lặp cho cùng một đơn đặt hàng và cảnh báo người dùng.
- **FR-013**: Hệ thống PHẢI cảnh báo khi số lượng nhập vượt quá số lượng trong đơn đặt hàng.

**Decal nhận diện kiện hàng**

- **FR-014**: Hệ thống PHẢI cho phép tạo thông tin decal cho từng kiện hàng gồm: mã kiện (duy nhất), mã sản phẩm, tên sản phẩm, số lượng, vị trí lưu kho, mã phiếu nhập kho.
- **FR-015**: Hệ thống PHẢI hỗ trợ xuất dữ liệu decal để in (ít nhất dạng PDF hoặc có thể in trực tiếp từ trình duyệt).
- **FR-016**: Nhân viên QC PHẢI có thể xác nhận đã dán decal để chuyển trạng thái phiếu.

**Chuyển giao vận hành kho**

- **FR-017**: Hệ thống PHẢI cho phép nhân viên QC đánh dấu "Hoàn thành kiểm tra" để chuyển phiếu sang "Chờ vận hành kho nhập kho".
- **FR-018**: Nhân viên Vận hành kho PHẢI có thể xem danh sách phiếu nhập kho đang chờ xử lý, bao gồm thông tin kiện hàng và vị trí lưu kho chỉ định.

**Vận hành kho và cập nhật tồn kho**

- **FR-019**: Nhân viên Vận hành kho PHẢI có thể xác nhận đã đưa hàng vào đúng vị trí lưu kho, với khả năng điều chỉnh vị trí thực tế nếu khác vị trí chỉ định.
- **FR-020**: Khi Vận hành kho xác nhận hoàn thành, hệ thống PHẢI tự động tăng số lượng tồn kho theo từng sản phẩm.
- **FR-021**: Tồn kho PHẢI được cập nhật ở hai cấp độ: theo kho (warehouse-level) và theo vị trí lưu kho (location-level).
- **FR-022**: Hệ thống PHẢI ghi lịch sử biến động tồn kho kèm số lượng thay đổi, loại biến động (nhập kho), thời gian, người xác nhận và mã phiếu nhập kho liên quan.

**Quản lý sản phẩm**

- **FR-023**: Khi sản phẩm trong phiếu nhập kho chưa tồn tại trong hệ thống, hệ thống PHẢI cho phép tạo sản phẩm mới với thông tin tối thiểu và gán danh mục/loại/nhóm hàng.
- **FR-024**: Khi sản phẩm đã tồn tại, hệ thống PHẢI tìm và liên kết tự động với sản phẩm đó khi xác nhận nhập kho.

**Phân quyền**

- **FR-025**: Chỉ nhân viên phòng Quản lý chất lượng mới được thực hiện các bước tiếp nhận, kiểm tra, tạo phiếu, dán decal, hoàn thành kiểm tra.
- **FR-026**: Chỉ Ban Giám đốc kho / Giám đốc kho mới được xử lý đơn có sai sót.
- **FR-027**: Chỉ nhân viên Vận hành kho mới được xác nhận đưa hàng vào vị trí và hoàn thành nhập kho.

### Key Entities

- **Phiếu nhập kho (Goods Receipt)**: Chứng từ ghi nhận một lần nhập hàng, bao gồm mã phiếu, liên kết đơn đặt hàng, nhà cung cấp, kho nhập, vị trí lưu kho, danh sách hàng hóa, người tạo, ngày tạo, trạng thái. Liên kết 1-1 với Đơn đặt hàng.
- **Đơn đặt hàng (Purchase Order)**: Đơn mua hàng đã gửi nhà cung cấp trước đó (thuộc phase trước), là điểm khởi đầu của quy trình nhập kho.
- **Kiện hàng (Package/Pallet)**: Đơn vị vật lý chứa sản phẩm, có mã kiện duy nhất, số lượng, và liên kết với decal nhận diện.
- **Decal nhận diện (Identification Label)**: Nhãn dán vật lý trên kiện hàng, chứa mã kiện, mã sản phẩm, tên, số lượng, vị trí, mã phiếu. Liên kết với thông tin trên hệ thống.
- **Sản phẩm (Product)**: Mặt hàng với mã sản phẩm, tên, danh mục, loại, nhóm hàng. Có thể là sản phẩm mới (tạo lần đầu) hoặc đã tồn tại.
- **Tồn kho (Inventory)**: Số lượng sản phẩm hiện có, theo dõi ở cấp kho (warehouse) và cấp vị trí lưu kho (location).
- **Vị trí lưu kho (Storage Location)**: Vị trí vật lý cụ thể trong kho (ví dụ: dãy A, kệ 3, tầng 2). Mỗi sản phẩm nhập vào một vị trí cụ thể.
- **Lịch sử biến động tồn kho (Inventory Movement Log)**: Ghi nhận mỗi lần tồn kho thay đổi: loại biến động, số lượng, thời gian, người thực hiện, phiếu liên quan.
- **Lịch sử trạng thái (Status History)**: Ghi nhận mỗi lần trạng thái của phiếu nhập kho thay đổi: trạng thái cũ, trạng thái mới, thời gian, người thực hiện, ghi chú.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Nhân viên QC hoàn thành toàn bộ quy trình từ tiếp nhận đến hoàn thành kiểm tra (bước 1-7) trong vòng 15 phút cho một đơn hàng thông thường.
- **SC-002**: Nhân viên Vận hành kho có thể xác nhận nhập kho và cập nhật tồn kho trong vòng 5 phút sau khi nhận bàn giao từ QC.
- **SC-003**: 100% lịch sử biến động tồn kho được ghi nhận chính xác và liên kết với phiếu nhập kho tương ứng - có thể kiểm tra bằng cách đối chiếu báo cáo tồn kho trước/sau nhập.
- **SC-004**: Tồn kho được cập nhật chính xác ngay sau khi Vận hành kho xác nhận hoàn thành - sai lệch 0 đơn vị so với số lượng trên phiếu nhập kho.
- **SC-005**: 100% phiếu nhập kho được liên kết với đúng đơn đặt hàng - không có phiếu mồ côi.
- **SC-006**: Mỗi sai sót được ghi nhận đầy đủ mô tả và thông báo đến Ban Giám đốc trong vòng 1 phút sau khi nhân viên QC submit.
- **SC-007**: Nhân viên với vai trò không phù hợp không thể thực hiện các hành động ngoài phạm vi phân quyền - 100% trường hợp bị từ chối đúng.
- **SC-008**: Danh sách phiếu chờ xử lý tải trong vòng 3 giây với tối thiểu 500 phiếu đồng thời trong hệ thống.

## Assumptions

- Đơn đặt hàng đã tồn tại trong hệ thống từ phase trước (lập kế hoạch và gửi đơn đặt hàng) và ở trạng thái phù hợp để bắt đầu tiếp nhận.
- Hệ thống xác thực và phân quyền đã hoạt động; ba vai trò chính (QC, Giám đốc kho, Vận hành kho) đã được định nghĩa từ phase trước.
- Danh mục kho và vị trí lưu kho đã được thiết lập trước trong hệ thống; nhập kho không tạo mới kho hoặc vị trí mà chỉ gán hàng vào vị trí đã có.
- Nhà cung cấp đã được lưu trong hệ thống từ trước; quy trình nhập kho không yêu cầu tạo mới nhà cung cấp.
- In decal được thực hiện qua máy in kết nối với thiết bị của người dùng; hệ thống chỉ cung cấp dữ liệu/tệp để in, không quản lý phần cứng máy in.
- Một phiếu nhập kho tương ứng với một đơn đặt hàng; nếu một đơn đặt hàng giao nhiều lần, mỗi lần giao sẽ có một phiếu nhập kho riêng.
- Phase này KHÔNG bao gồm: lập kế hoạch nhập hàng, gửi đơn đặt hàng, xuất kho, đóng gói, phân loại, điều chuyển kho, kiểm kê kho, báo cáo nhập/xuất/tồn.
- Ngôn ngữ giao diện chính là tiếng Việt; tất cả thông báo, nhãn, và nội dung hướng đến người dùng sử dụng tiếng Việt.
