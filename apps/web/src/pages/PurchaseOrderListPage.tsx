import React, { useState, useEffect, useCallback } from 'react'
import { ColumnDef } from '@tanstack/react-table'
import { 
  fetchPurchaseOrders, fetchPurchaseOrderDetail, 
  sendPurchaseOrder, recordSupplierResponse, cancelPurchaseOrder,
  PurchaseOrder, PurchaseOrderDetail 
} from '../api/purchaseOrders'
import { startReceiving } from '../api/goodsReceipts'
import { listUsersApi } from '../api/users'
import { PageHeader } from '../components/ui/PageHeader'
import { DataTable } from '../components/data/DataTable'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../components/ui/Dialog'
import { ShoppingCart, X, Send, CheckCircle, XCircle, Trash2, PackageCheck } from 'lucide-react'
import { format } from 'date-fns'
import { vi } from 'date-fns/locale'
import { useAuthStore } from '../stores/auth.store'
import { useNavigate } from 'react-router-dom'

const STATUS_LABELS: Record<string, string> = {
  WAITING_PERIOD: 'Chờ đến kỳ',
  SENT_TO_SUPPLIER: 'Đã gửi NCC',
  SUPPLIER_CONFIRMED_AVAILABLE: 'NCC xác nhận có hàng',
  SUPPLIER_CONFIRMED_UNAVAILABLE: 'NCC không có hàng',
  CANCELLED: 'Đã hủy',
}

const STATUS_COLORS: Record<string, string> = {
  WAITING_PERIOD: 'bg-slate-100 text-slate-700 border-slate-200',
  SENT_TO_SUPPLIER: 'bg-blue-50 text-blue-700 border-blue-100',
  SUPPLIER_CONFIRMED_AVAILABLE: 'bg-green-50 text-green-700 border-green-100',
  SUPPLIER_CONFIRMED_UNAVAILABLE: 'bg-orange-50 text-orange-700 border-orange-100',
  CANCELLED: 'bg-red-50 text-red-700 border-red-100',
}

const FILTER_TABS = [
  { key: '', label: 'Tất cả' },
  { key: 'WAITING_PERIOD', label: 'Chờ gửi' },
  { key: 'SENT_TO_SUPPLIER', label: 'Đã gửi' },
  { key: 'SUPPLIER_CONFIRMED_AVAILABLE', label: 'NCC có hàng' },
  { key: 'SUPPLIER_CONFIRMED_UNAVAILABLE', label: 'NCC không có hàng' },
  { key: 'CANCELLED', label: 'Đã hủy' },
]

const StatusBadge: React.FC<{ status: string }> = ({ status }) => (
  <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${STATUS_COLORS[status] ?? 'bg-gray-50 text-gray-600 border-gray-200'}`}>
    {STATUS_LABELS[status] ?? status}
  </span>
)

const LIMIT = 20

const PurchaseOrderListPage: React.FC = () => {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const isAdminOrWD = user?.role === 'system_administrator' || user?.role === 'warehouse_director'
  
  const [orders, setOrders] = useState<PurchaseOrder[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [offset, setOffset] = useState(0)
  const [statusFilter, setStatusFilter] = useState('')
  const [selectedOrder, setSelectedOrder] = useState<PurchaseOrderDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailOpen, setDetailOpen] = useState(false)
  const [actionLoading, setActionLoading] = useState<string | null>(null)
  const [selectedReceiverId, setSelectedReceiverId] = useState('')
  const [qcStaff, setQcStaff] = useState<Array<{ id: string; fullName: string; employeeCode: string }>>([]) 
  const [qcStaffLoading, setQcStaffLoading] = useState(false)
  const [createReceiptOpen, setCreateReceiptOpen] = useState(false)


  const fetchOrders = useCallback(async () => {
    setLoading(true)
    try {
      const result = await fetchPurchaseOrders({ status: statusFilter || undefined, limit: LIMIT, offset })
      setOrders(result.orders)
      setTotal(result.total)
    } catch (err) {
      console.error('Không thể tải danh sách đơn hàng:', err)
    } finally {
      setLoading(false)
    }
  }, [statusFilter, offset])

  useEffect(() => { fetchOrders() }, [fetchOrders])

  const handleTabChange = (key: string) => {
    setStatusFilter(key)
    setOffset(0)
  }

  const handleRowClick = async (order: PurchaseOrder) => {
    setDetailOpen(true)
    setDetailLoading(true)
    try {
      const detail = await fetchPurchaseOrderDetail(order.id)
      setSelectedOrder(detail)
    } catch (err: any) {
      console.error('Không thể tải chi tiết đơn hàng:', err)
      alert(err?.response?.data?.error?.message ?? 'Không thể tải chi tiết đơn hàng')
      setDetailOpen(false)
    } finally {

      setDetailLoading(false)
    }
  }

  const handleSend = async (orderId: string) => {
    if (!confirm('Bạn có chắc chắn muốn gửi đơn hàng này ngay bây giờ?')) return
    setActionLoading('send')
    try {
      await sendPurchaseOrder(orderId)
      await fetchOrders()
      setDetailOpen(false)
    } catch (err: any) {
      alert(err?.response?.data?.error?.message ?? 'Lỗi khi gửi đơn hàng')
    } finally {
      setActionLoading(null)
    }
  }

  const handleRecordResponse = async (orderId: string, hasStock: boolean) => {
    const msg = hasStock ? 'Xác nhận nhà cung cấp có đủ hàng?' : 'Xác nhận nhà cung cấp không có hàng?'
    if (!confirm(msg)) return
    setActionLoading(hasStock ? 'confirm_yes' : 'confirm_no')
    try {
      await recordSupplierResponse(orderId, { hasStock, responseNote: 'Xác nhận bởi Admin/Quản lý' })
      await fetchOrders()
      setDetailOpen(false)
    } catch (err: any) {
      alert(err?.response?.data?.error?.message ?? 'Lỗi khi ghi nhận phản hồi')
    } finally {
      setActionLoading(null)
    }
  }

  const handleCancel = async (orderId: string) => {
    const reason = prompt('Nhập lý do hủy đơn hàng (ít nhất 5 ký tự):')
    if (reason === null) return
    if (reason.trim().length < 5) {
      alert('Lý do hủy quá ngắn')
      return
    }
    setActionLoading('cancel')
    try {
      await cancelPurchaseOrder(orderId, reason.trim())
      await fetchOrders()
      setDetailOpen(false)
    } catch (err: any) {
      alert(err?.response?.data?.error?.message ?? 'Lỗi khi hủy đơn hàng')
    } finally {
      setActionLoading(null)
    }
  }

  const handleCreateReceipt = async () => {
    if (!selectedOrder) return
    const wid = selectedOrder.warehouseId || 'wh-001'
    if (!selectedReceiverId) {
      alert('Vui lòng chọn người tiếp nhận')
      return
    }
    const receiverUser = qcStaff.find(u => u.id === selectedReceiverId)
    if (!receiverUser) {
      alert('Không tìm thấy thông tin người tiếp nhận')
      return
    }
    setActionLoading('create_receipt')
    try {
      const receipt = await startReceiving({
        purchaseOrderId: selectedOrder.id,
        warehouseId: wid,
        receivedAt: new Date().toISOString(),
        receiverName: receiverUser.fullName,
      })
      setCreateReceiptOpen(false)
      setDetailOpen(false)
      navigate(`/goods-receipts/${receipt.id}`)
    } catch (err: any) {
      alert(err?.response?.data?.error?.message ?? 'Lỗi khi tạo phiếu nhập kho')
    } finally {
      setActionLoading(null)
    }
  }

  const totalPages = Math.ceil(total / LIMIT)
  const currentPage = Math.floor(offset / LIMIT) + 1

  const columns: ColumnDef<PurchaseOrder>[] = [
    {
      accessorKey: 'orderCode',
      header: 'Mã đơn hàng',
    },
    {
      accessorKey: 'supplierName',
      header: 'Nhà cung cấp',
      cell: ({ row }) => row.original.supplierName ?? '—',
    },
    {
      accessorKey: 'status',
      header: 'Trạng thái',
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
    },
    {
      accessorKey: 'sentAt',
      header: 'Ngày gửi',
      cell: ({ row }) =>
        row.original.sentAt ? format(new Date(row.original.sentAt), 'dd/MM/yyyy', { locale: vi }) : '—',
    },
    {
      id: 'action',
      header: '',
      cell: ({ row }) => (
        <button
          onClick={(e) => {
            e.stopPropagation()
            handleRowClick(row.original)
          }}
          className="text-blue-600 hover:underline text-sm font-medium"
        >
          Xem chi tiết
        </button>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Đơn hàng mua"
        description="Theo dõi trạng thái đơn đặt hàng với nhà cung cấp"
        icon={<ShoppingCart className="w-6 h-6" />}
      />

      {/* Filter tabs */}
      <div className="flex gap-1 flex-wrap border-b border-slate-200 pb-px">
        {FILTER_TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => handleTabChange(tab.key)}
            className={`px-4 py-2 text-sm font-medium rounded-t transition-colors ${
              statusFilter === tab.key
                ? 'text-blue-600 border-b-2 border-blue-600 bg-blue-50'
                : 'text-slate-600 hover:text-slate-800 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div onClick={(e) => {
        // Handle row click via event delegation since DataTable doesn't support onRowClick
        const row = (e.target as HTMLElement).closest('tr[data-row]')
        if (row) {
          const idx = Number(row.getAttribute('data-row'))
          if (!isNaN(idx) && orders[idx]) handleRowClick(orders[idx])
        }
      }}>
        <DataTable
          columns={columns}
          data={orders}
          isLoading={loading}
          emptyState={<div className="py-8 text-center text-slate-400">Không có đơn hàng nào</div>}
        />
      </div>

      {/* Pagination */}
      {total > LIMIT && (
        <div className="flex items-center justify-between text-sm text-slate-600">
          <span>Trang {currentPage} / {totalPages} ({total} đơn hàng)</span>
          <div className="flex gap-2">
            <button
              disabled={offset === 0}
              onClick={() => setOffset(Math.max(0, offset - LIMIT))}
              className="px-3 py-1 rounded border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Trước
            </button>
            <button
              disabled={offset + LIMIT >= total}
              onClick={() => setOffset(offset + LIMIT)}
              className="px-3 py-1 rounded border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Sau
            </button>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <DialogTitle>Chi tiết đơn hàng</DialogTitle>
              <button onClick={() => setDetailOpen(false)} className="p-1 rounded hover:bg-slate-100">
                <X size={16} />
              </button>
            </div>
            <DialogDescription className="sr-only">
              Xem thông tin chi tiết các mặt hàng và trạng thái của đơn hàng mua.
            </DialogDescription>
          </DialogHeader>

          {detailLoading ? (
            <div className="py-12 text-center text-slate-400">Đang tải...</div>
          ) : selectedOrder ? (
            <div className="space-y-6 pt-2">
              {/* Order header */}
              <div className="grid grid-cols-2 gap-4 text-sm bg-slate-50 p-4 rounded-xl border border-slate-100">
                <div>
                  <span className="text-slate-500 block mb-1">Mã đơn hàng</span>
                  <p className="font-bold text-lg text-slate-900">{selectedOrder.orderCode}</p>
                </div>
                <div>
                  <span className="text-slate-500 block mb-1">Trạng thái</span>
                  <p><StatusBadge status={selectedOrder.status} /></p>
                </div>
                <div>
                  <span className="text-slate-500 block mb-1 text-xs uppercase tracking-wider font-semibold">Nhà cung cấp</span>
                  <p className="font-medium text-slate-800">{selectedOrder.supplier?.name ?? selectedOrder.supplierName ?? '—'}</p>
                </div>
                <div>
                  <span className="text-slate-500 block mb-1 text-xs uppercase tracking-wider font-semibold">Ngày gửi</span>
                  <p className="text-slate-800">{selectedOrder.sentAt ? format(new Date(selectedOrder.sentAt), 'dd/MM/yyyy HH:mm', { locale: vi }) : '—'}</p>
                </div>
              </div>

              {/* Items table */}
              <div>
                <h4 className="font-semibold text-sm text-slate-800 mb-3 flex items-center gap-2">
                  <ShoppingCart className="w-4 h-4 text-blue-600" />
                  Danh sách sản phẩm
                </h4>
                <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="text-left px-4 py-3 font-medium">Tên sản phẩm</th>
                        <th className="text-right px-4 py-3 font-medium">Số lượng</th>
                        <th className="text-right px-4 py-3 font-medium">Đơn giá</th>
                        <th className="text-right px-4 py-3 font-medium">Thành tiền</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {selectedOrder.items.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                          <td className="px-4 py-3 text-slate-700">{item.productName ?? item.productId}</td>
                          <td className="px-4 py-3 text-right font-medium text-slate-900">{item.quantity}</td>
                          <td className="px-4 py-3 text-right text-slate-600">{item.unitPrice.toLocaleString('vi-VN')}đ</td>
                          <td className="px-4 py-3 text-right font-bold text-blue-600">{item.subtotal.toLocaleString('vi-VN')}đ</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Action Buttons for Admin/WD */}
              {isAdminOrWD && selectedOrder.status !== 'CANCELLED' && (
                <div className="pt-4 border-t border-slate-100 flex flex-wrap gap-3 justify-end">
                  <button
                    onClick={() => handleCancel(selectedOrder.id)}
                    disabled={!!actionLoading}
                    className="flex items-center gap-2 px-4 py-2 border border-red-200 text-red-600 rounded-lg hover:bg-red-50 text-sm font-medium transition-all disabled:opacity-50"
                  >
                    {actionLoading === 'cancel' ? (
                      <span className="w-4 h-4 border-2 border-red-600 border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <Trash2 className="w-4 h-4" />
                    )}
                    Hủy đơn hàng
                  </button>

                  {selectedOrder.status === 'WAITING_PERIOD' && (
                    <button
                      onClick={() => handleSend(selectedOrder.id)}
                      disabled={!!actionLoading}
                      className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm font-medium shadow-sm shadow-blue-100 transition-all disabled:opacity-50"
                    >
                      {actionLoading === 'send' ? (
                        <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <Send className="w-4 h-4" />
                      )}
                      Gửi ngay
                    </button>
                  )}

                  {(selectedOrder.status === 'WAITING_PERIOD' || selectedOrder.status === 'SENT_TO_SUPPLIER') && (
                    <>
                      <button
                        onClick={() => handleRecordResponse(selectedOrder.id, false)}
                        disabled={!!actionLoading}
                        className="flex items-center gap-2 px-4 py-2 bg-orange-100 text-orange-700 rounded-lg hover:bg-orange-200 text-sm font-medium transition-all disabled:opacity-50"
                      >
                        {actionLoading === 'confirm_no' ? (
                          <span className="w-4 h-4 border-2 border-orange-700 border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <XCircle className="w-4 h-4" />
                        )}
                        Xác nhận hết hàng
                      </button>
                      <button
                        onClick={() => handleRecordResponse(selectedOrder.id, true)}
                        disabled={!!actionLoading}
                        className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm font-medium shadow-sm shadow-green-100 transition-all disabled:opacity-50"
                      >
                        {actionLoading === 'confirm_yes' ? (
                          <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <CheckCircle className="w-4 h-4" />
                        )}
                        Xác nhận có hàng
                      </button>
                    </>
                  )}

                  {/* Create Goods Receipt - for SUPPLIER_CONFIRMED_AVAILABLE */}
                  {selectedOrder.status === 'SUPPLIER_CONFIRMED_AVAILABLE' && (
                    <button
                      onClick={async () => {
                        setSelectedReceiverId('')
                        setCreateReceiptOpen(true)
                        setQcStaffLoading(true)
                        try {
                          // Người tiếp nhận theo spec-004: nhân viên QC
                          const res = await listUsersApi({ role: 'quality_management_staff', status: 'active', limit: 100 })
                          setQcStaff(res.data.map(u => ({ id: u.id, fullName: u.fullName, employeeCode: u.employeeCode })))
                        } catch {
                          setQcStaff([])
                        } finally {
                          setQcStaffLoading(false)
                        }
                      }}
                      disabled={!!actionLoading}
                      className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 text-sm font-medium shadow-sm transition-all disabled:opacity-50"
                    >
                      <PackageCheck className="w-4 h-4" />
                      Tạo phiếu nhập kho
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Create Receipt Dialog */}
      <Dialog open={createReceiptOpen} onOpenChange={setCreateReceiptOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Tạo phiếu nhập kho</DialogTitle>
            <DialogDescription>
              Ghi nhận hàng đã giao đến kho. Phiếu sẽ được tạo và chuyển sang bước kiểm tra hàng hóa (QC).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            {/* Kho nhập - tự động từ PO */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Kho nhập</label>
              <div className="w-full rounded-md border border-slate-100 bg-slate-50 px-3 py-2 text-sm text-slate-700 font-mono">
                {selectedOrder?.warehouseId ?? 'wh-001'}
              </div>
              <p className="text-xs text-slate-400">Mã kho được lấy tự động từ đơn đặt hàng</p>
            </div>

            {/* Người tiếp nhận - QC staff dropdown */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Người tiếp nhận
                <span className="ml-1 text-slate-400 normal-case font-normal">(Nhân viên QC)</span>
              </label>
              {qcStaffLoading ? (
                <div className="flex items-center gap-2 text-sm text-slate-400 py-2">
                  <span className="w-4 h-4 border-2 border-slate-300 border-t-slate-600 rounded-full animate-spin" />
                  Đang tải danh sách...
                </div>
              ) : (
                <select
                  className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400 bg-white"
                  value={selectedReceiverId}
                  onChange={e => setSelectedReceiverId(e.target.value)}
                >
                  <option value="">-- Chọn người tiếp nhận --</option>
                  {qcStaff.map(u => (
                    <option key={u.id} value={u.id}>
                      {u.fullName} ({u.employeeCode})
                    </option>
                  ))}
                  {qcStaff.length === 0 && (
                    <option disabled>Không có nhân viên QC nào</option>
                  )}
                </select>
              )}
              <p className="text-xs text-slate-400">
                Chỉ hiển thị nhân viên có vai trò: <code className="bg-slate-100 px-1 rounded">quality_management_staff</code>
              </p>
            </div>
          </div>
          <div className="flex gap-3 justify-end pt-2">
            <button
              onClick={() => setCreateReceiptOpen(false)}
              className="px-4 py-2 text-sm border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Hủy
            </button>
            <button
              onClick={handleCreateReceipt}
              disabled={actionLoading === 'create_receipt' || !selectedReceiverId}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white text-sm font-medium rounded-lg hover:bg-emerald-700 disabled:opacity-50"
            >
              {actionLoading === 'create_receipt' ? (
                <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <PackageCheck className="w-4 h-4" />
              )}
              Xác nhận tạo phiếu
            </button>
          </div>
        </DialogContent>
      </Dialog>

    </div>
  )
}

export default PurchaseOrderListPage
