import React, { useState, useEffect, useCallback } from 'react'
import { ColumnDef } from '@tanstack/react-table'
import {
  listUsersApi,
  createUserApi,
  updateUserApi,
  changeUserRoleApi,
  changeStatusApi,
  changePasswordApi,
} from '../api/users'
import { UserResponse, UserRole, UserStatus, USER_ROLES, USER_STATUSES } from '@wms/shared'
import { DataTable } from '../components/data/DataTable'
import { PageHeader } from '../components/ui/PageHeader'
import { StatusBadge } from '../components/data/StatusBadge'
import { Button } from '../components/ui/Button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '../components/ui/Dialog'
import { Users } from 'lucide-react'
import { useToastStore } from '../stores/toast.store'
import { useAuthStore } from '../stores/auth.store'

const ROLE_LABELS: Record<UserRole, string> = {
  system_administrator: 'Quản trị hệ thống',
  hr_manager: 'Quản lý nhân sự',
  warehouse_director: 'Giám đốc kho',
  accounting_staff: 'Nhân viên kế toán',
  quality_management_staff: 'Nhân viên quản lý chất lượng',
  warehouse_operations_manager: 'Trưởng phòng vận hành kho',
  warehouse_operator: 'Nhân viên vận hành kho',
  supplier_portal: 'Nhà cung cấp',
}

const STATUS_LABELS: Record<UserStatus, string> = {
  active: 'Hoạt động',
  inactive: 'Không hoạt động',
  locked: 'Bị khóa',
  deleted: 'Đã xóa',
}

type DialogMode = 'create' | 'edit' | 'change-role' | 'change-status' | 'change-password' | null

const UserManagementPage: React.FC = () => {
  const [users, setUsers] = useState<UserResponse[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const limit = 20

  const [dialogMode, setDialogMode] = useState<DialogMode>(null)
  const [selectedUser, setSelectedUser] = useState<UserResponse | null>(null)
  const [submitting, setSubmitting] = useState(false)

  // Form states
  const [formData, setFormData] = useState({
    username: '', password: '', fullName: '', employeeCode: '', role: 'warehouse_operator' as UserRole, email: '',
  })
  const [newRole, setNewRole] = useState<UserRole>('warehouse_operator')
  const [newStatus, setNewStatus] = useState<UserStatus>('active')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [formError, setFormError] = useState<string | null>(null)

  const addToast = useToastStore((s) => s.addToast)
  const currentUser = useAuthStore((s) => s.user)
  const isAdmin = currentUser?.role === 'system_administrator'
  const isHR = currentUser?.role === 'hr_manager'
  const canCreate = isAdmin || isHR

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300)
    return () => clearTimeout(t)
  }, [search])

  const fetchUsers = useCallback(async () => {
    setIsLoading(true)
    try {
      const res = await listUsersApi({
        search: debouncedSearch || undefined,
        status: statusFilter !== 'all' ? statusFilter : undefined,
        page,
        limit,
      })
      if (res.ok) {
        setUsers(res.data)
        setTotal(res.meta.total)
      }
    } catch (err) {
      console.error('Failed to fetch users', err)
    } finally {
      setIsLoading(false)
    }
  }, [debouncedSearch, statusFilter, page])

  useEffect(() => { fetchUsers() }, [fetchUsers])

  const openCreate = () => {
    setFormData({ username: '', password: '', fullName: '', employeeCode: '', role: 'warehouse_operator', email: '' })
    setFormError(null)
    setDialogMode('create')
  }

  const openEdit = (user: UserResponse) => {
    setSelectedUser(user)
    setFormData({ username: user.username, password: '', fullName: user.fullName, employeeCode: user.employeeCode, role: user.role, email: user.email ?? '' })
    setFormError(null)
    setDialogMode('edit')
  }

  const openChangeRole = (user: UserResponse) => {
    setSelectedUser(user)
    setNewRole(user.role)
    setFormError(null)
    setDialogMode('change-role')
  }

  const openChangeStatus = (user: UserResponse) => {
    setSelectedUser(user)
    setNewStatus(user.status)
    setFormError(null)
    setDialogMode('change-status')
  }

  const openChangePassword = (user: UserResponse) => {
    setSelectedUser(user)
    setNewPassword('')
    setConfirmPassword('')
    setFormError(null)
    setDialogMode('change-password')
  }

  const closeDialog = () => {
    setDialogMode(null)
    setSelectedUser(null)
    setFormError(null)
  }

  const handleCreate = async () => {
    if (!formData.username || !formData.password || !formData.fullName || !formData.employeeCode) {
      setFormError('Vui lòng điền đầy đủ thông tin bắt buộc')
      return
    }
    setSubmitting(true)
    setFormError(null)
    try {
      const res = await createUserApi({
        username: formData.username,
        password: formData.password,
        fullName: formData.fullName,
        employeeCode: formData.employeeCode,
        role: formData.role,
        email: formData.email || undefined,
      })
      if (res.ok) {
        addToast('Tạo tài khoản thành công', 'success')
        closeDialog()
        fetchUsers()
      }
    } catch (err: any) {
      setFormError(err.response?.data?.error?.message || 'Tạo tài khoản thất bại')
    } finally {
      setSubmitting(false)
    }
  }

  const handleEdit = async () => {
    if (!selectedUser) return
    setSubmitting(true)
    setFormError(null)
    try {
      const res = await updateUserApi(selectedUser.id, {
        fullName: formData.fullName || undefined,
        email: formData.email || null,
      })
      if (res.ok) {
        addToast('Cập nhật thông tin thành công', 'success')
        closeDialog()
        fetchUsers()
      }
    } catch (err: any) {
      setFormError(err.response?.data?.error?.message || 'Cập nhật thất bại')
    } finally {
      setSubmitting(false)
    }
  }

  const handleChangeRole = async () => {
    if (!selectedUser) return
    setSubmitting(true)
    setFormError(null)
    try {
      const res = await changeUserRoleApi(selectedUser.id, { role: newRole })
      if (res.ok) {
        addToast('Cập nhật vai trò thành công', 'success')
        closeDialog()
        fetchUsers()
      }
    } catch (err: any) {
      setFormError(err.response?.data?.error?.message || 'Cập nhật vai trò thất bại')
    } finally {
      setSubmitting(false)
    }
  }

  const handleChangeStatus = async () => {
    if (!selectedUser) return
    setSubmitting(true)
    setFormError(null)
    try {
      const res = await changeStatusApi(selectedUser.id, { status: newStatus })
      if (res.ok) {
        addToast('Cập nhật trạng thái thành công', 'success')
        closeDialog()
        fetchUsers()
      }
    } catch (err: any) {
      setFormError(err.response?.data?.error?.message || 'Cập nhật trạng thái thất bại')
    } finally {
      setSubmitting(false)
    }
  }

  const handleChangePassword = async () => {
    if (!selectedUser) return
    if (newPassword.length < 8) {
      setFormError('Mật khẩu phải có ít nhất 8 ký tự')
      return
    }
    setSubmitting(true)
    setFormError(null)
    try {
      const res = await changePasswordApi(selectedUser.id, { newPassword })
      if (res.ok) {
        addToast('Đổi mật khẩu thành công', 'success')
        closeDialog()
      }
    } catch (err: any) {
      setFormError(err.response?.data?.error?.message || 'Đổi mật khẩu thất bại')
    } finally {
      setSubmitting(false)
    }
  }

  const totalPages = Math.ceil(total / limit)

  const columns: ColumnDef<UserResponse>[] = [
    {
      header: 'Người dùng',
      accessorFn: (user) => user.fullName,
      id: 'fullName',
      cell: ({ row }) => (
        <div>
          <div className="font-medium text-slate-900">{row.original.fullName}</div>
          <div className="text-xs text-slate-500">@{row.original.username}</div>
        </div>
      ),
    },
    {
      header: 'Mã NV',
      accessorKey: 'employeeCode',
      cell: ({ row }) => row.original.employeeCode,
    },
    {
      header: 'Vai trò',
      accessorKey: 'role',
      cell: ({ row }) => (
        <span className="capitalize text-xs font-medium px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-100">
          {ROLE_LABELS[row.original.role] ?? row.original.role}
        </span>
      ),
    },
    {
      header: 'Trạng thái',
      accessorKey: 'status',
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
    },
    {
      header: 'Thao tác',
      id: 'actions',
      cell: ({ row }) => (
        <div className="flex gap-1 flex-wrap">
          {canCreate && (
            row.original.role === 'system_administrator' ? (
              <Button variant="outline" size="sm" onClick={() => openChangePassword(row.original)}>Mật khẩu</Button>
            ) : (
              <>
                <Button variant="outline" size="sm" onClick={() => openEdit(row.original)}>Sửa</Button>
                <Button variant="outline" size="sm" onClick={() => openChangeRole(row.original)}>Vai trò</Button>
                <Button variant="outline" size="sm" onClick={() => openChangeStatus(row.original)}>Trạng thái</Button>
                <Button variant="outline" size="sm" onClick={() => openChangePassword(row.original)}>Mật khẩu</Button>
              </>
            )
          )}
        </div>
      ),
    },
  ]

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Quản lý người dùng"
        description="Quản lý tài khoản, phân quyền và trạng thái nhân viên"
        icon={<Users size={24} />}
      >
        {canCreate && <Button onClick={openCreate}>Tạo tài khoản</Button>}
      </PageHeader>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <input
          type="text"
          placeholder="Tìm kiếm theo tên, mã NV..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1) }}
          className="px-3 py-2 border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500 w-64"
        />
        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1) }}
          className="px-3 py-2 border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="all">Tất cả trạng thái</option>
          {USER_STATUSES.map((s) => (
            <option key={s} value={s}>{STATUS_LABELS[s]}</option>
          ))}
        </select>
      </div>

      <DataTable columns={columns} data={users} isLoading={isLoading} />

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex justify-between items-center text-sm text-slate-600">
          <span>Tổng: {total} người dùng</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Trước</Button>
            <span className="px-3 py-1.5 border rounded-md bg-white">{page} / {totalPages}</span>
            <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>Sau</Button>
          </div>
        </div>
      )}

      {/* Create Dialog */}
      <Dialog open={dialogMode === 'create'} onOpenChange={(open) => !open && closeDialog()}>
        <DialogContent>
          <DialogHeader><DialogTitle>Tạo tài khoản mới</DialogTitle></DialogHeader>
          <div className="space-y-3">
            {formError && <div className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded">{formError}</div>}
            <div>
              <label className="block text-sm font-medium mb-1">Tên đăng nhập *</label>
              <input className="w-full px-3 py-2 border rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500" value={formData.username} onChange={(e) => setFormData(f => ({ ...f, username: e.target.value }))} />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Mật khẩu *</label>
              <input type="password" className="w-full px-3 py-2 border rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500" value={formData.password} onChange={(e) => setFormData(f => ({ ...f, password: e.target.value }))} />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Họ và tên *</label>
              <input className="w-full px-3 py-2 border rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500" value={formData.fullName} onChange={(e) => setFormData(f => ({ ...f, fullName: e.target.value }))} />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Mã nhân viên *</label>
              <input className="w-full px-3 py-2 border rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500" value={formData.employeeCode} onChange={(e) => setFormData(f => ({ ...f, employeeCode: e.target.value }))} />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Vai trò</label>
              <select className="w-full px-3 py-2 border rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500" value={formData.role} onChange={(e) => setFormData(f => ({ ...f, role: e.target.value as UserRole }))}>
                {USER_ROLES
                  .filter(r => isAdmin || r !== 'system_administrator')
                  .map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Email</label>
              <input type="email" className="w-full px-3 py-2 border rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500" value={formData.email} onChange={(e) => setFormData(f => ({ ...f, email: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={closeDialog}>Hủy</Button>
            <Button disabled={submitting} onClick={handleCreate}>{submitting ? 'Đang xử lý...' : 'Tạo tài khoản'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={dialogMode === 'edit'} onOpenChange={(open) => !open && closeDialog()}>
        <DialogContent>
          <DialogHeader><DialogTitle>Chỉnh sửa thông tin</DialogTitle></DialogHeader>
          <div className="space-y-3">
            {formError && <div className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded">{formError}</div>}
            <div className="text-sm text-slate-500">Tên đăng nhập: <strong>{selectedUser?.username}</strong></div>
            <div>
              <label className="block text-sm font-medium mb-1">Họ và tên</label>
              <input className="w-full px-3 py-2 border rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500" value={formData.fullName} onChange={(e) => setFormData(f => ({ ...f, fullName: e.target.value }))} />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Email</label>
              <input type="email" className="w-full px-3 py-2 border rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500" value={formData.email} onChange={(e) => setFormData(f => ({ ...f, email: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={closeDialog}>Hủy</Button>
            <Button disabled={submitting} onClick={handleEdit}>{submitting ? 'Đang xử lý...' : 'Lưu thay đổi'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Change Role Dialog */}
      <Dialog open={dialogMode === 'change-role'} onOpenChange={(open) => !open && closeDialog()}>
        <DialogContent>
          <DialogHeader><DialogTitle>Thay đổi vai trò</DialogTitle></DialogHeader>
          <div className="space-y-3">
            {formError && <div className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded">{formError}</div>}
            <div className="text-sm text-slate-500">Người dùng: <strong>{selectedUser?.fullName}</strong></div>
            <div>
              <label className="block text-sm font-medium mb-1">Vai trò mới</label>
              <select className="w-full px-3 py-2 border rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500" value={newRole} onChange={(e) => setNewRole(e.target.value as UserRole)}>
                {USER_ROLES
                  .filter(r => isAdmin || r !== 'system_administrator')
                  .map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
              </select>
            </div>
            <p className="text-xs text-amber-700 bg-amber-50 px-3 py-2 rounded border border-amber-100">
              Lưu ý: Thay đổi vai trò sẽ đăng xuất người dùng này khỏi tất cả thiết bị.
            </p>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={closeDialog}>Hủy</Button>
            <Button disabled={submitting || newRole === selectedUser?.role} onClick={handleChangeRole}>{submitting ? 'Đang xử lý...' : 'Xác nhận'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Change Status Dialog */}
      <Dialog open={dialogMode === 'change-status'} onOpenChange={(open) => !open && closeDialog()}>
        <DialogContent>
          <DialogHeader><DialogTitle>Thay đổi trạng thái</DialogTitle></DialogHeader>
          <div className="space-y-3">
            {formError && <div className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded">{formError}</div>}
            <div className="text-sm text-slate-500">Người dùng: <strong>{selectedUser?.fullName}</strong></div>
            <div>
              <label className="block text-sm font-medium mb-1">Trạng thái mới</label>
              <select className="w-full px-3 py-2 border rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500" value={newStatus} onChange={(e) => setNewStatus(e.target.value as UserStatus)}>
                {USER_STATUSES.filter(s => s !== 'deleted').map((s) => (
                  <option key={s} value={s}>{STATUS_LABELS[s]}</option>
                ))}
              </select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={closeDialog}>Hủy</Button>
            <Button disabled={submitting || newStatus === selectedUser?.status} onClick={handleChangeStatus}>{submitting ? 'Đang xử lý...' : 'Xác nhận'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Change Password Dialog */}
      <Dialog open={dialogMode === 'change-password'} onOpenChange={(open) => !open && closeDialog()}>
        <DialogContent>
          <DialogHeader><DialogTitle>Đổi mật khẩu</DialogTitle></DialogHeader>
          <div className="space-y-3">
            {formError && <div className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded">{formError}</div>}
            <div className="text-sm text-slate-500">Người dùng: <strong>{selectedUser?.fullName}</strong></div>
            <div>
              <label className="block text-sm font-medium mb-1">Mật khẩu mới *</label>
              <input type="password" className="w-full px-3 py-2 border rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={closeDialog}>Hủy</Button>
            <Button disabled={submitting} onClick={handleChangePassword}>{submitting ? 'Đang xử lý...' : 'Đổi mật khẩu'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default UserManagementPage
