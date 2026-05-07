# Feature Specification: Hệ thống Xác thực và Phân quyền (Authentication & Authorization)

**Feature Branch**: `002-auth-authorization`  
**Created**: 2026-05-07  
**Status**: Draft  

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Đăng nhập vào hệ thống (Priority: P1)

Nhân viên kho mở giao diện hệ thống, nhập tên tài khoản và mật khẩu, sau đó được xác thực và truy cập vào các chức năng phù hợp với role của mình. Nếu tài khoản không hợp lệ hoặc bị khóa, hệ thống hiển thị thông báo lỗi bằng tiếng Việt và từ chối truy cập. Phiên đăng nhập tự động hết hạn sau 1 giờ không hoạt động và yêu cầu đăng nhập lại.

**Why this priority**: Đây là cổng vào duy nhất của toàn bộ hệ thống. Không có xác thực thì không thể vận hành bất kỳ chức năng nào khác.

**Independent Test**: Có thể kiểm thử độc lập bằng cách tạo tài khoản thủ công trong cơ sở dữ liệu, sau đó thực hiện đăng nhập / đăng xuất và xác nhận phiên hết hạn sau 1 giờ không hoạt động.

**Acceptance Scenarios**:

1. **Given** tài khoản Active và mật khẩu đúng, **When** nhân viên đăng nhập, **Then** hệ thống cho phép truy cập và hiển thị giao diện phù hợp với role.
2. **Given** tài khoản Active và mật khẩu sai, **When** nhân viên đăng nhập, **Then** hệ thống hiển thị thông báo "Sai tài khoản hoặc mật khẩu" và không cấp quyền truy cập.
3. **Given** tài khoản có trạng thái Locked, **When** nhân viên đăng nhập, **Then** hệ thống hiển thị thông báo "Tài khoản bị khóa" và từ chối đăng nhập.
4. **Given** tài khoản có trạng thái Inactive hoặc Deleted, **When** nhân viên đăng nhập, **Then** hệ thống hiển thị thông báo "Tài khoản không hoạt động" và từ chối đăng nhập.
5. **Given** phiên đăng nhập đã hoạt động hơn 1 giờ không có tương tác, **When** nhân viên thực hiện bất kỳ thao tác nào, **Then** hệ thống yêu cầu đăng nhập lại.
6. **Given** nhân viên đã đăng nhập, **When** nhân viên nhấn đăng xuất, **Then** phiên bị hủy và nhân viên được chuyển về trang đăng nhập.

---

### User Story 2 - Quản trị viên quản lý tài khoản nhân viên (Priority: P1)

Quản trị viên hệ thống có thể cập nhật thông tin tài khoản, khóa, mở khóa, vô hiệu hóa hoặc xóa mềm tài khoản. Trưởng phòng Nhân sự có quyền tạo tài khoản mới cho nhân viên.

**Why this priority**: Quản lý tài khoản là điều kiện tiên quyết để mọi nhân viên có thể sử dụng hệ thống.

**Independent Test**: Có thể kiểm thử bằng cách đăng nhập với tài khoản có quyền tương ứng và thực hiện từng thao tác quản lý tài khoản, sau đó xác nhận trạng thái thay đổi chính xác.

**Acceptance Scenarios**:

1. **Given** Trưởng phòng Nhân sự đã đăng nhập, **When** tạo tài khoản mới với thông tin hợp lệ và mã nhân viên chưa tồn tại, **Then** tài khoản mới được tạo với trạng thái Active và thông tin được ghi vào audit log.
2. **Given** Trưởng phòng Nhân sự đã đăng nhập, **When** tạo tài khoản với mã nhân viên hoặc tên tài khoản đã tồn tại, **Then** hệ thống hiển thị thông báo "Mã nhân viên hoặc tài khoản đã tồn tại" và không tạo tài khoản trùng lặp.
3. **Given** Quản trị viên đã đăng nhập, **When** khóa tài khoản của một nhân viên, **Then** tài khoản chuyển sang trạng thái Locked và hành động được ghi vào audit log.
4. **Given** Quản trị viên đã đăng nhập, **When** mở khóa tài khoản Locked, **Then** tài khoản chuyển về trạng thái Active và hành động được ghi vào audit log.
5. **Given** Quản trị viên đã đăng nhập, **When** xóa mềm một tài khoản, **Then** tài khoản chuyển sang trạng thái Deleted và không thể đăng nhập được nữa, hành động được ghi vào audit log.
6. **Given** Quản trị viên đã đăng nhập, **When** cập nhật thông tin tài khoản, **Then** thông tin được lưu và hành động được ghi vào audit log.

---

### User Story 3 - Quản trị viên gán role và phân quyền (Priority: P2)

Quản trị viên hệ thống gán role cho từng tài khoản nhân viên. Người dùng sau khi đăng nhập chỉ có thể truy cập các chức năng mà role của họ được phép.

**Why this priority**: Phân quyền đảm bảo an toàn dữ liệu và tuân thủ nghiệp vụ. Mọi chức năng trong các phase tiếp theo đều phụ thuộc vào hệ thống phân quyền này.

**Independent Test**: Có thể kiểm thử bằng cách gán và thay đổi role của một tài khoản, đăng nhập với tài khoản đó và xác nhận chỉ thấy / truy cập được đúng các chức năng được phép.

**Acceptance Scenarios**:

1. **Given** Quản trị viên đã đăng nhập, **When** gán role cho tài khoản nhân viên, **Then** role được cập nhật và hành động được ghi vào audit log.
2. **Given** nhân viên đã đăng nhập với một role cụ thể, **When** truy cập chức năng được phép, **Then** hệ thống cho phép thực hiện chức năng đó.
3. **Given** nhân viên đã đăng nhập với một role không có quyền, **When** truy cập chức năng không được phép, **Then** hệ thống chặn truy cập và hiển thị thông báo "Bạn không có quyền truy cập chức năng này".
4. **Given** Quản trị viên thay đổi role của một tài khoản đang hoạt động, **When** nhân viên đó thực hiện thao tác tiếp theo, **Then** hệ thống áp dụng phân quyền mới theo role đã được cập nhật.

---

### User Story 4 - Xem nhật ký kiểm toán (Priority: P3)

Quản trị viên hoặc người có thẩm quyền có thể xem nhật ký ghi lại toàn bộ các hành động quan trọng trên hệ thống tài khoản.

**Why this priority**: Audit log cần thiết cho kiểm soát nội bộ và phát hiện sự cố bảo mật, nhưng không ảnh hưởng đến vận hành hàng ngày.

**Independent Test**: Có thể kiểm thử bằng cách thực hiện các hành động như đăng nhập, tạo tài khoản, khóa tài khoản, sau đó kiểm tra audit log có ghi đầy đủ thông tin (loại hành động, tài khoản thực hiện, thời gian, kết quả).

**Acceptance Scenarios**:

1. **Given** bất kỳ hành động quan trọng nào được thực hiện (đăng nhập thành công/thất bại, tạo/cập nhật/khóa/mở khóa/xóa tài khoản, thay đổi role, truy cập trái phép), **When** hành động hoàn tất, **Then** hệ thống ghi vào audit log với đầy đủ: loại hành động, tài khoản thực hiện, đối tượng bị tác động, thời gian, kết quả (thành công/thất bại).
2. **Given** Quản trị viên muốn xem audit log, **When** truy cập danh sách nhật ký, **Then** hệ thống hiển thị danh sách các hành động đã ghi, có thể lọc theo loại hành động và khoảng thời gian.

---

### Edge Cases

- Điều gì xảy ra khi quản trị viên cố gắng xóa mềm chính tài khoản của mình?
- Điều gì xảy ra khi tài khoản đang trong phiên đăng nhập bị khóa bởi quản trị viên từ một phiên khác?
- Điều gì xảy ra khi nhân viên cố gắng truy cập URL chức năng không được phép trực tiếp?
- Điều gì xảy ra khi hệ thống nhận nhiều yêu cầu đăng nhập thất bại liên tiếp cho cùng một tài khoản?

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Hệ thống PHẢI cho phép nhân viên đăng nhập bằng tên tài khoản và mật khẩu.
- **FR-002**: Hệ thống PHẢI tự động hết hạn phiên sau 1 giờ không có hoạt động và yêu cầu đăng nhập lại.
- **FR-003**: Hệ thống KHÔNG được cung cấp chức năng "nhớ mật khẩu".
- **FR-004**: Hệ thống PHẢI chặn đăng nhập với tài khoản có trạng thái Inactive, Locked, hoặc Deleted.
- **FR-005**: Hệ thống PHẢI hiển thị thông báo lỗi bằng tiếng Việt cho tất cả các trường hợp từ chối truy cập.
- **FR-006**: Hệ thống PHẢI mã hóa (hash) mật khẩu trước khi lưu trữ; không lưu mật khẩu dưới dạng văn bản thường.
- **FR-007**: Hệ thống KHÔNG được trả về mật khẩu dưới bất kỳ hình thức nào thông qua bất kỳ giao diện nào.
- **FR-008**: Mỗi nhân viên PHẢI chỉ có một tài khoản duy nhất trong hệ thống.
- **FR-009**: Trưởng phòng Nhân sự PHẢI có khả năng tạo tài khoản mới cho nhân viên.
- **FR-010**: Quản trị viên hệ thống PHẢI có khả năng cập nhật, khóa, mở khóa, vô hiệu hóa và xóa mềm tài khoản.
- **FR-011**: Quản trị viên hệ thống PHẢI có khả năng gán và thay đổi role của tài khoản.
- **FR-012**: Hệ thống PHẢI hỗ trợ đúng 7 role: System Administrator, HR Manager, Warehouse Director, Accounting Staff, Quality Management Staff, Warehouse Operations Manager, Warehouse Operator.
- **FR-013**: Hệ thống PHẢI chặn người dùng truy cập chức năng không thuộc phạm vi quyền của role họ được gán, và thông báo lỗi bằng tiếng Việt.
- **FR-014**: Hệ thống PHẢI ghi audit log cho tất cả các hành động sau: tạo tài khoản, cập nhật tài khoản, khóa, mở khóa, xóa mềm, thay đổi role, thay đổi quyền, đăng nhập thành công, đăng nhập thất bại, đăng xuất, truy cập trái phép.
- **FR-015**: Mỗi bản ghi audit log PHẢI lưu đầy đủ: loại hành động, tài khoản thực hiện, đối tượng bị tác động (nếu có), thời gian, và kết quả.
- **FR-016**: Hệ thống PHẢI hiển thị thông báo lỗi tiếng Việt cho các trường hợp: sai tài khoản/mật khẩu, tài khoản bị khóa, tài khoản không hoạt động, không đủ quyền, phiên hết hạn, trùng lặp mã nhân viên/tên tài khoản.

### Key Entities

- **Tài khoản (Account)**: Thông tin đăng nhập của nhân viên, bao gồm tên tài khoản, mật khẩu đã mã hóa, trạng thái (Active / Inactive / Locked / Deleted), liên kết với một nhân viên duy nhất.
- **Nhân viên (Employee)**: Thực thể nghiệp vụ đại diện cho một người làm việc trong kho; mỗi nhân viên có mã nhân viên duy nhất.
- **Role**: Phân loại chức năng được gán cho tài khoản, xác định tập hợp quyền truy cập. Một tài khoản có một role tại một thời điểm.
- **Phiên đăng nhập (Session)**: Trạng thái xác thực hiện tại của người dùng, có thời hạn 1 giờ tính từ lần tương tác cuối. Phiên bị hủy khi đăng xuất hoặc hết hạn.
- **Nhật ký kiểm toán (Audit Log)**: Bản ghi bất biến của mọi hành động quan trọng, bao gồm actor, action, target, timestamp, result.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Nhân viên có thể hoàn thành quy trình đăng nhập trong vòng 30 giây kể từ khi mở giao diện.
- **SC-002**: 100% các trường hợp từ chối đăng nhập (sai mật khẩu, tài khoản bị khóa/vô hiệu hóa) hiển thị đúng thông báo tiếng Việt phù hợp.
- **SC-003**: 100% mật khẩu được lưu dưới dạng mã hóa; không có trường hợp nào mật khẩu rõ ràng (plain text) xuất hiện trong bất kỳ đầu ra hệ thống nào.
- **SC-004**: 100% các hành động trong danh sách audit log được ghi lại đầy đủ trong vòng 1 giây sau khi hành động xảy ra.
- **SC-005**: Phiên đăng nhập tự động hết hạn chính xác sau 1 giờ không hoạt động trong 100% trường hợp kiểm thử.
- **SC-006**: 100% các yêu cầu truy cập chức năng không được phép bị chặn và thông báo lỗi tiếng Việt được hiển thị.
- **SC-007**: Quản trị viên có thể tạo, khóa, mở khóa, xóa mềm tài khoản và thay đổi role trong vòng 1 phút mỗi thao tác.
- **SC-008**: Hệ thống không cho phép tồn tại hai tài khoản có cùng mã nhân viên hoặc tên tài khoản; 100% yêu cầu tạo trùng bị từ chối với thông báo rõ ràng.

## Assumptions

- Người dùng truy cập hệ thống qua giao diện web trên máy tính để bàn (không yêu cầu tối ưu cho mobile trong phase này).
- Mỗi tài khoản chỉ được gán một role tại một thời điểm; không hỗ trợ đa role trong phase này.
- Không có chức năng tự đặt lại mật khẩu (self-service password reset); quản trị viên xử lý yêu cầu đổi mật khẩu.
- Không tích hợp với hệ thống xác thực bên ngoài (SSO, LDAP, OAuth); xác thực nội bộ hoàn toàn.
- Audit log chỉ ghi, không hỗ trợ chỉnh sửa hoặc xóa bởi bất kỳ người dùng nào.
- Sau khi phiên hết hạn, dữ liệu chưa lưu sẽ bị mất; hệ thống không tự lưu bản nháp.
- Tài khoản Deleted là xóa mềm (soft delete); dữ liệu vẫn lưu trong cơ sở dữ liệu nhưng không thể đăng nhập và không hiển thị trong danh sách quản lý bình thường.
- Không có giới hạn số lần đăng nhập thất bại tự động kích hoạt khóa tài khoản trong phase này (khóa chỉ do quản trị viên thực hiện thủ công).
