import React, { useState, useEffect, useCallback } from 'react'
import { ColumnDef } from '@tanstack/react-table'
import { 
  fetchPurchaseOrders, 
  fetchPurchaseOrderDetail, 
  recordSupplierResponse,
  PurchaseOrder, 
  PurchaseOrderDetail 
} from '../api/purchaseOrders'
import { PageHeader } from '../components/ui/PageHeader'
import { DataTable } from '../components/data/DataTable'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/ui/Dialog'
import { Button } from '../components/ui/Button'
import { Package, X, CheckCircle, XCircle } from 'lucide-react'
import { format } from 'date-fns'
import { vi } from 'date-fns/locale'

const STATUS_LABELS: Record<string, string> = {
  SENT_TO_SUPPLIER: 'Mới (Chờ phản hồi)',
  SUPPLIER_CONFIRMED_AVAILABLE: 'Đã xác nhận có hàng',
  SUPPLIER_CONFIRMED_UNAVAILABLE: 'Đã báo hết hàng',
  CANCELLED: 'Đã hủy',
}

const STATUS_COLORS: Record<string, string> = {
  SENT_TO_SUPPLIER: 'bg-blue-50 text-blue-700 border-blue-100',
  SUPPLIER_CONFIRMED_AVAILABLE: 'bg-green-50 text-green-700 border-green-100',
  SUPPLIER_CONFIRMED_UNAVAILABLE: 'bg-orange-50 text-orange-700 border-orange-100',
  CANCELLED: 'bg-red-50 text-red-700 border-red-100',
}

const FILTER_TABS = [
  { key: 'SENT_TO_SUPPLIER', label: 'Cần phản hồi' },
  { key: 'SUPPLIER_CONFIRMED_AVAILABLE', label: 'Đã xác nhận' },
  { key: 'SUPPLIER_CONFIRMED_UNAVAILABLE', label: 'Hết hàng' },
  { key: '', label: 'Tất cả' },
]

const StatusBadge: React.FC<{ status: string }> = ({ status }) => (
  <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${STATUS_COLORS[status] ?? 'bg-gray-50 text-gray-600 border-gray-200'}`}>
    {STATUS_LABELS[status] ?? status}
  </span>
)

const LIMIT = 20

const SupplierPortalPage: React.FC = () => {
  const [orders, setOrders] = useState<PurchaseOrder[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [offset, setOffset] = useState(0)
  const [statusFilter, setStatusFilter] = useState('SENT_TO_SUPPLIER')
  const [selectedOrder, setSelectedOrder] = useState<PurchaseOrderDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailOpen, setDetailOpen] = useState(false)
  
  const [submitting, setSubmitting] = useState(false)
  const [responseNote, setResponseNote] = useState('')

  const fetchOrders = useCallback(async () => {
    setLoading(true)
    try {
      const result = await fetchPurchaseOrders({ 
        status: statusFilter || undefined, 
        limit: LIMIT, 
        offset 
      })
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
    setResponseNote('')
    try {
      const detail = await fetchPurchaseOrderDetail(order.id)
      setSelectedOrder(detail)
    } catch (err) {
      console.error('Không thể tải chi tiết đơn hàng:', err)
    } finally {
      setDetailLoading(false)
    }
  }

  const handleResponse = async (hasStock: boolean) => {
    if (!selectedOrder) return
    setSubmitting(true)
    try {
      await recordSupplierResponse(selectedOrder.id, {
        hasStock,
        responseNote: responseNote.trim() || undefined
      })
      setDetailOpen(false)
      fetchOrders()
    } catch (err) {
      console.error('Lỗi khi phản hồi đơn hàng:', err)
      alert('Có lỗi xảy ra khi gửi phản hồi.')
    } finally {
      setSubmitting(false)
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
      accessorKey: 'status',
      header: 'Trạng thái',
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
    },
    {
      accessorKey: 'sentAt',
      header: 'Ngày nhận',
      cell: ({ row }) =>
        row.original.sentAt ? format(new Date(row.original.sentAt), 'dd/MM/yyyy HH:mm', { locale: vi }) : '—',
    },
    {
      id: 'action',
      header: 'Hành động',
      cell: ({ row }) => (
        <Button variant="ghost" size="sm" onClick={(e) => {
          e.stopPropagation()
          handleRowClick(row.original)
        }}>
          Xem & Phản hồi
        </Button>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cổng thông tin Nhà cung cấp"
        description="Xem và xác nhận khả năng cung ứng cho các đơn hàng mới"
        icon={<Package className="w-6 h-6" />}
      />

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

      <DataTable
        columns={columns}
        data={orders}
        isLoading={loading}
        onRowClick={handleRowClick}
        emptyState={<div className="py-8 text-center text-slate-400">Không có đơn hàng nào</div>}
      />

      {total > LIMIT && (
        <div className="flex items-center justify-between text-sm text-slate-600">
          <span>Trang {currentPage} / {totalPages} ({total} đơn hàng)</span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={offset === 0}
              onClick={() => setOffset(Math.max(0, offset - LIMIT))}
            >
              Trước
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={offset + LIMIT >= total}
              onClick={() => setOffset(offset + LIMIT)}
            >
              Sau
            </Button>
          </div>
        </div>
      )}

      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <DialogTitle>Chi tiết đơn đặt hàng</DialogTitle>
              <button onClick={() => setDetailOpen(false)} className="p-1 rounded hover:bg-slate-100">
                <X size={16} />
              </button>
            </div>
          </DialogHeader>

          {detailLoading ? (
            <div className="py-12 text-center text-slate-400">Đang tải...</div>
          ) : selectedOrder ? (
            <div className="space-y-6 pt-2">
              <div className="grid grid-cols-2 gap-4 text-sm bg-slate-50 p-4 rounded-lg border border-slate-200">
                <div>
                  <span className="text-slate-500">Mã đơn hàng</span>
                  <p className="font-bold text-lg text-slate-900">{selectedOrder.orderCode}</p>
                </div>
                <div>
                  <span className="text-slate-500">Trạng thái hiện tại</span>
                  <p><StatusBadge status={selectedOrder.status} /></p>
                </div>
                <div>
                  <span className="text-slate-500">Ngày nhận yêu cầu</span>
                  <p className="font-medium">
                    {selectedOrder.sentAt ? format(new Date(selectedOrder.sentAt), 'dd/MM/yyyy HH:mm', { locale: vi }) : '—'}
                  </p>
                </div>
              </div>

              <div>
                <h4 className="font-semibold text-sm text-slate-800 mb-3 flex items-center gap-2">
                  <Package size={16} className="text-slate-400" />
                  Danh sách sản phẩm yêu cầu
                </h4>
                <div className="border border-slate-200 rounded-lg overflow-hidden shadow-sm">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="text-left px-4 py-3">Tên sản phẩm</th>
                        <th className="text-right px-4 py-3">Số lượng</th>
                        <th className="text-right px-4 py-3">Đơn giá dự kiến</th>
                        <th className="text-right px-4 py-3">Thành tiền</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {selectedOrder.items.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                          <td className="px-4 py-3 font-medium text-slate-700">{item.productName ?? item.productId}</td>
                          <td className="px-4 py-3 text-right tabular-nums">{item.quantity.toLocaleString('vi-VN')}</td>
                          <td className="px-4 py-3 text-right tabular-nums text-slate-600">{item.unitPrice.toLocaleString('vi-VN')}đ</td>
                          <td className="px-4 py-3 text-right font-semibold tabular-nums text-blue-700">{item.subtotal.toLocaleString('vi-VN')}đ</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-slate-50/80 font-semibold border-t border-slate-200">
                      <tr>
                        <td colSpan={3} className="px-4 py-3 text-right text-slate-600">Tổng cộng:</td>
                        <td className="px-4 py-3 text-right text-blue-800 text-lg tabular-nums">
                          {selectedOrder.items.reduce((sum, item) => sum + item.subtotal, 0).toLocaleString('vi-VN')}đ
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>

              {selectedOrder.status === 'SENT_TO_SUPPLIER' && (
                <div className="space-y-4 border-t border-slate-200 pt-6">
                  <div className="space-y-2">
                    <label className="text-sm font-semibold text-slate-700">Ghi chú phản hồi (Tùy chọn)</label>
                    <textarea
                      value={responseNote}
                      onChange={(e) => setResponseNote(e.target.value)}
                      placeholder="Ví dụ: Hàng có sẵn, sẽ giao trong 2 ngày..."
                      className="w-full min-h-[80px] p-3 text-sm rounded-md border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-shadow"
                    />
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3 pt-2">
                    <Button 
                      className="flex-1 h-12 text-base font-semibold bg-green-600 hover:bg-green-700 shadow-sm text-white"
                      onClick={() => handleResponse(true)}
                      disabled={submitting}
                    >
                      <CheckCircle className="mr-2 h-5 w-5" />
                      Xác nhận CÓ ĐỦ hàng
                    </Button>
                    <Button 
                      variant="outline"
                      className="flex-1 h-12 text-base font-semibold border-red-200 text-red-700 hover:bg-red-50"
                      onClick={() => handleResponse(false)}
                      disabled={submitting}
                    >
                      <XCircle className="mr-2 h-5 w-5" />
                      Báo HẾT HÀNG
                    </Button>
                  </div>
                  <p className="text-xs text-center text-slate-400">
                    Lưu ý: Phản hồi của bạn sẽ được gửi ngay lập tức cho bộ phận thu mua.
                  </p>
                </div>
              )}

              {selectedOrder.status !== 'SENT_TO_SUPPLIER' && (
                <div className="bg-slate-50 p-4 rounded-md border border-dashed border-slate-200 text-center">
                  <p className="text-sm text-slate-500 italic">
                    Bạn đã gửi phản hồi cho đơn hàng này vào lúc {selectedOrder.updatedAt ? format(new Date(selectedOrder.updatedAt), 'dd/MM/yyyy HH:mm', { locale: vi }) : '—'}
                  </p>
                </div>
              )}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default SupplierPortalPage
