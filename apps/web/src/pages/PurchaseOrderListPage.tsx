import React, { useState, useEffect, useCallback } from 'react'
import { ColumnDef } from '@tanstack/react-table'
import { fetchPurchaseOrders, fetchPurchaseOrderDetail, PurchaseOrder, PurchaseOrderDetail } from '../api/purchaseOrders'
import { PageHeader } from '../components/ui/PageHeader'
import { DataTable } from '../components/data/DataTable'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/ui/Dialog'
import { ShoppingCart, X } from 'lucide-react'
import { format } from 'date-fns'
import { vi } from 'date-fns/locale'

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
  const [orders, setOrders] = useState<PurchaseOrder[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [offset, setOffset] = useState(0)
  const [statusFilter, setStatusFilter] = useState('')
  const [selectedOrder, setSelectedOrder] = useState<PurchaseOrderDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailOpen, setDetailOpen] = useState(false)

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
    } catch (err) {
      console.error('Không thể tải chi tiết đơn hàng:', err)
    } finally {
      setDetailLoading(false)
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
      header: 'Hành động',
      cell: () => <span className="text-slate-400 text-sm">Sắp có</span>,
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
          </DialogHeader>

          {detailLoading ? (
            <div className="py-12 text-center text-slate-400">Đang tải...</div>
          ) : selectedOrder ? (
            <div className="space-y-4 pt-2">
              {/* Order header */}
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <span className="text-slate-500">Mã đơn hàng</span>
                  <p className="font-semibold">{selectedOrder.orderCode}</p>
                </div>
                <div>
                  <span className="text-slate-500">Trạng thái</span>
                  <p><StatusBadge status={selectedOrder.status} /></p>
                </div>
                <div>
                  <span className="text-slate-500">Nhà cung cấp</span>
                  <p className="font-medium">{selectedOrder.supplier?.name ?? selectedOrder.supplierName ?? '—'}</p>
                </div>
                <div>
                  <span className="text-slate-500">Ngày gửi</span>
                  <p>{selectedOrder.sentAt ? format(new Date(selectedOrder.sentAt), 'dd/MM/yyyy HH:mm', { locale: vi }) : '—'}</p>
                </div>
              </div>

              {/* Items table */}
              <div>
                <h4 className="font-medium text-sm text-slate-700 mb-2">Danh sách sản phẩm</h4>
                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-slate-600">
                      <tr>
                        <th className="text-left px-3 py-2">Tên sản phẩm</th>
                        <th className="text-right px-3 py-2">Số lượng</th>
                        <th className="text-right px-3 py-2">Đơn giá</th>
                        <th className="text-right px-3 py-2">Thành tiền</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedOrder.items.map((item) => (
                        <tr key={item.id} className="border-t border-slate-100">
                          <td className="px-3 py-2">{item.productName ?? item.productId}</td>
                          <td className="px-3 py-2 text-right">{item.quantity}</td>
                          <td className="px-3 py-2 text-right">{item.unitPrice.toLocaleString('vi-VN')}đ</td>
                          <td className="px-3 py-2 text-right font-medium">{item.subtotal.toLocaleString('vi-VN')}đ</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default PurchaseOrderListPage
