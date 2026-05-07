# Data Model: Hệ thống Xác thực và Phân quyền

## Entities

### 1. users

Bảng chính lưu tài khoản nhân viên.

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| id | uuid | PK, default gen_random_uuid() | |
| username | varchar(64) | UNIQUE NOT NULL | Tên đăng nhập |
| password_hash | varchar(256) | NOT NULL | bcrypt hash, không bao giờ trả về |
| full_name | varchar(256) | NOT NULL | Họ tên hiển thị |
| employee_code | varchar(32) | UNIQUE NOT NULL | Mã nhân viên nội bộ |
| email | varchar(256) | UNIQUE | Tùy chọn |
| role | varchar(64) | NOT NULL | Enum 7 giá trị (xem bên dưới) |
| status | varchar(16) | NOT NULL, default 'active' | active/inactive/locked/deleted |
| created_at | timestamptz | NOT NULL, defaultNow() | |
| updated_at | timestamptz | NOT NULL, defaultNow() | |
| deleted_at | timestamptz | nullable | Soft delete timestamp |

**Role Enum** (7 giá trị cố định):
```
system_administrator
hr_manager
warehouse_director
accounting_staff
quality_management_staff
warehouse_operations_manager
warehouse_operator
```

**Status Enum** (4 giá trị):
```
active      → Đang hoạt động, có thể đăng nhập
inactive    → Bị vô hiệu hóa, không thể đăng nhập
locked      → Bị khóa (do admin), không thể đăng nhập
deleted     → Đã xóa mềm, không thể đăng nhập, ẩn khỏi danh sách
```

**Indexes**:
- UNIQUE on `username`
- UNIQUE on `employee_code`
- Index on `status` (cho query lọc nhanh)

---

### 2. audit_entries (existing — extended)

Tái sử dụng bảng hiện có. Không thêm cột. Chỉ mở rộng tập `action_type`:

| action_type value | Mô tả |
|-------------------|-------|
| `login_success` | Đăng nhập thành công |
| `login_failure` | Đăng nhập thất bại (sai pass, tài khoản không hợp lệ) |
| `logout` | Đăng xuất |
| `user_created` | Tạo tài khoản mới |
| `user_updated` | Cập nhật thông tin tài khoản |
| `user_locked` | Khóa tài khoản |
| `user_unlocked` | Mở khóa tài khoản |
| `user_deactivated` | Vô hiệu hóa tài khoản |
| `user_deleted` | Xóa mềm tài khoản |
| `role_changed` | Thay đổi role |
| `unauthorized_access` | Truy cập trái phép (thiếu quyền) |

Mapping fields cho auth events:
- `record_table`: `'users'`
- `record_id`: UUID của user bị tác động (hoặc UUID của actor nếu là login event)
- `actor_id`: UUID của user thực hiện hành động
- `actor_name`: Họ tên hiển thị của actor
- `diff`: JSON object chứa trước/sau (với `user_updated`, `role_changed`); null cho events khác

---

## State Transitions

```
                   ┌──────────┐
         create    │          │  lock
        ─────────► │  active  ├──────────► locked
                   │          │◄────────── 
                   └────┬─────┘  unlock
                        │
                        │ deactivate
                        ▼
                   ┌──────────┐
                   │ inactive │
                   └────┬─────┘
                        │
                        │ soft delete (from any status)
                        ▼
                   ┌──────────┐
                   │ deleted  │  (terminal — không phục hồi trong phase này)
                   └──────────┘
```

**Rules**:
- Chỉ admin có thể chuyển trạng thái.
- Admin không thể tự xóa mềm tài khoản của chính mình.
- Khi tài khoản đang đăng nhập bị lock/inactive/deleted → request tiếp theo của họ bị từ chối (Redis session TTL vẫn tồn tại nhưng middleware check DB status).

---

## Session Lifecycle

```
POST /auth/login
  → Verify password (bcrypt)
  → Check status = 'active'
  → signAccessToken(userId, name, role)  [expires: 15m]
  → SET session:active:{userId} EX 3600  [Redis, sliding window]
  → Return { token, user }

Mỗi authenticated request:
  → verifyToken(jwt)
  → Check blocklist (logout revocation)
  → Check user status in DB (lock/inactive real-time enforcement)
  → SETEX session:active:{userId} 3600   [reset sliding window]

POST /auth/logout
  → addToBlocklist(jti, remainingTtl)
  → DEL session:active:{userId}
```

---

## RBAC Permission Map

Permission được hardcode trong middleware — không lưu DB vì 7 roles cố định theo spec.

```typescript
const ROLE_PERMISSIONS = {
  system_administrator: ['*'],  // full access
  hr_manager: ['users:create', 'users:read', 'users:list'],
  warehouse_director: ['users:read', 'users:list', ...],
  // ... others read-only for user management
}
```

Chi tiết permissions cho từng route sẽ được định nghĩa trong `contracts/auth-permissions.md`.
