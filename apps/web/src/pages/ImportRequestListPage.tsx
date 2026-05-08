import React, { useState, useEffect, useCallback } from 'react'
import { ColumnDef } from '@tanstack/react-table'
import {
  fetchImportRequests, fetchImportRequestDetail,
  approveImportRequest, rejectImportRequest,
  ImportRequest, ImportRequestDetail,
} from '../api/importRequests'
import { PageHeader } from '../components/ui/PageHeader'
import { DataTable } from '../components/data/DataTable'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/ui/Dialog'
import { FileCheck, X } from 'lucide-react'
import { format } from 'date-fns'
import { vi } from 'date-fns/locale'
import { useAuthStore } from '../stores/auth.store'

const STATUS_LABELS: Record<string, string> = {
  PENDING_WAREHOUSE_DIRECTOR: 'Chờ giám đốc kho xác nhận',
  WAREHOUSE_DIRECTOR_APPROVED: 'Giám đốc kho đã xác nhận',
  WAREHOUSE_DIRECTOR_REJECTED: 'Giám đốc kho từ chối',
}

const STATUS_COLORS: Record<string, string> = {
  PENDING_WAREHOUSE_DIRECTOR: 'bg-yellow-50 text-yellow-700 border-yellow-200',
  WAREHOUSE_DIRECTOR_APPROVED: 'bg-green-50 text-green-700 border-green-100',
  WAREHOUSE_DIRECTOR_REJECTED: 'bg-red-50 text-red-700 border-red-100',
}

const StatusBadge: React.FC<{ status: string }> = ({ status }) => (
  <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${STATUS_COLORS[status] ?? 'bg-gray-50 text-gray-600 border-gray-200'}`}>
    {STATUS_LABELS[status] ?? status}
  </span>
)

const LIMIT = 20

const FILTER_TABS = [
  { key: '', label: 'Tất cả' },
  { key: 'PENDING_WAREHOUSE_DIRECTOR', label: 'Chờ xác nhận' },
  { key: 'WAREHOUSE_DIRECTOR_APPROVED', label: 'Đã xác nhận' },
  { key: 'WAREHOUSE_DIRECTOR_REJECTED', label: 'Từ chối' },
]

const ImportRequestListPage: React.FC = () => {
  const user = useAuthStore((s) => s.user)
  const canReview =
    user?.role === 'warehouse_director' || user?.role === 'system_administrator'
  const [requests, setRequests] = useState<ImportRequest[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [offset, setOffset] = useState(0)
  const [statusFilter, setStatusFilter] = useState('PENDING_WAREHOUSE_DIRECTOR')

  const [detailOpen, setDetailOpen] = useState(false)
  const [detail, setDetail] = useState<ImportRequestDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)

  const [rejectOpen, setRejectOpen] = useState(false)
  const [rejectTarget, setRejectTarget] = useState<string | null>(null)
  const [rejectReason, setRejectReason] = useState('')
  const [rejectLoading, setRejectLoading] = useState(false)

  const [actionLoading, setActionLoading] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const r = await fetchImportRequests({ status: statusFilter || undefined, limit: LIMIT, offset })
      setRequests(r.requests)
      setTotal(r.total)
    } catch { /* ignore */ } finally { setLoading(false) }
  }, [statusFilter, offset])

  useEffect(() => { load() }, [load])

  const openDetail = async (req: ImportRequest) => {
    setDetailOpen(true)
    setDetailLoading(true)
    try { setDetail(await fetchImportRequestDetail(req.id)) }
    catch { /* ignore */ } finally { setDetailLoading(false) }
  }

  const handleApprove = async (reqId: string) => {
    if (!confirm('Xác nhận duyệt phiếu yêu cầu này?')) return
    setActionLoading(reqId)
    try {
      await approveImportRequest(reqId)
      await load()
      setDetailOpen(false)
    } catch (err: any) {
      alert(err?.response?.data?.error?.message ?? 'Lỗi duyệt phiếu')
    } finally { setActionLoading(null) }
  }

  const openReject = (reqId: string) => {
    setRejectTarget(reqId)
    setRejectReason('')
    setRejectOpen(true)
  }

  const handleReject = async () => {
    if (!rejectTarget || rejectReason.trim().length < 5) return
    setRejectLoading(true)
    try {
      await rejectImportRequest(rejectTarget, rejectReason.trim())
      setRejectOpen(false)
      await load()
      setDetailOpen(false)
    } catch (err: any) {
      alert(err?.response?.data?.error?.message ?? 'Lỗi từ chối')
    } finally { setRejectLoading(false) }
  }

  const columns: ColumnDef<ImportRequest>[] = [
    { accessorKey: 'requestCode', header: 'Mã phiếu yêu cầu' },
    { accessorKey: 'planCode', header: 'Mã kế hoạch', cell: ({ row }) => row.original.planCode ?? '—' },
    { accessorKey: 'status', header: 'Trạng thái', cell: ({ row }) => <StatusBadge status={row.original.status} /> },
    {
      accessorKey: 'createdAt', header: 'Ngày tạo',
      cell: ({ row }) => format(new Date(row.original.createdAt), 'dd/MM/yyyy HH:mm', { locale: vi }),
    },
    {
      id: 'action', header: '',
      cell: ({ row }) => (
        <button onClick={(e) => { e.stopPropagation(); openDetail(row.original) }}
          className="text-blue-600 hover:underline text-sm">Xem</button>
      ),
    },
  ]

  const totalPages = Math.ceil(total / LIMIT)
  const currentPage = Math.floor(offset / LIMIT) + 1

  return (
    <div className="space-y-6">
      <PageHeader
        title="Phiếu yêu cầu đặt hàng"
        description="Xem xét và phê duyệt phiếu yêu cầu đặt hàng từ kế toán"
        icon={<FileCheck className="w-6 h-6" />}
      />

      <div className="flex gap-1 flex-wrap border-b border-slate-200 pb-px">
        {FILTER_TABS.map((tab) => (
          <button key={tab.key}
            onClick={() => { setStatusFilter(tab.key); setOffset(0) }}
            className={`px-4 py-2 text-sm font-medium rounded-t transition-colors ${
              statusFilter === tab.key
                ? 'text-blue-600 border-b-2 border-blue-600 bg-blue-50'
                : 'text-slate-600 hover:text-slate-800 hover:bg-slate-50'
            }`}
          >{tab.label}</button>
        ))}
      </div>

      <div onClick={(e) => {
        const row = (e.target as HTMLElement).closest('tr[data-row]')
        if (row) { const idx = Number(row.getAttribute('data-row')); if (!isNaN(idx) && requests[idx]) openDetail(requests[idx]) }
      }}>
        <DataTable columns={columns} data={requests} isLoading={loading}
          emptyState={<div className="py-8 text-center text-slate-400">Không có phiếu yêu cầu nào</div>}
        />
      </div>

      {total > LIMIT && (
        <div className="flex items-center justify-between text-sm text-slate-600">
          <span>Trang {currentPage} / {totalPages} ({total} phiếu)</span>
          <div className="flex gap-2">
            <button disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - LIMIT))}
              className="px-3 py-1 rounded border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed">Trước</button>
            <button disabled={offset + LIMIT >= total} onClick={() => setOffset(offset + LIMIT)}
              className="px-3 py-1 rounded border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed">Sau</button>
          </div>
        </div>
      )}

      {/* Detail dialog */}
      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <DialogTitle>Chi tiết phiếu yêu cầu</DialogTitle>
              <button onClick={() => setDetailOpen(false)} className="p-1 rounded hover:bg-slate-100"><X size={16} /></button>
            </div>
          </DialogHeader>
          {detailLoading ? (
            <div className="py-12 text-center text-slate-400">Đang tải...</div>
          ) : detail ? (
            <div className="space-y-4 pt-2">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div><span className="text-slate-500">Mã phiếu</span><p className="font-semibold">{detail.requestCode}</p></div>
                <div><span className="text-slate-500">Trạng thái</span><p><StatusBadge status={detail.status} /></p></div>
                {detail.plan && (
                  <>
                    <div><span className="text-slate-500">Mã kế hoạch</span><p>{detail.plan.planCode}</p></div>
                    <div><span className="text-slate-500">Kỳ đặt hàng</span><p>{format(new Date(detail.plan.expectedDate), 'dd/MM/yyyy', { locale: vi })}</p></div>
                    <div><span className="text-slate-500">Người lập</span><p>{detail.plan.creatorName ?? '—'}</p></div>
                    {detail.plan.periodNote && (
                      <div><span className="text-slate-500">Ghi chú kỳ</span><p>{detail.plan.periodNote}</p></div>
                    )}
                  </>
                )}
                {detail.warehouseDirectorNote && (
                  <div className="col-span-2">
                    <span className="text-slate-500">Lý do từ chối</span>
                    <p className="text-red-600">{detail.warehouseDirectorNote}</p>
                  </div>
                )}
              </div>

              <div>
                <h4 className="font-medium text-sm text-slate-700 mb-2">Danh sách hàng hóa</h4>
                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-slate-600">
                      <tr>
                        <th className="text-left px-3 py-2">Sản phẩm</th>
                        <th className="text-left px-3 py-2">Nhà cung cấp</th>
                        <th className="text-right px-3 py-2">Số lượng</th>
                        <th className="text-right px-3 py-2">Đơn giá dự kiến</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.items.map((item) => (
                        <tr key={item.id} className="border-t border-slate-100">
                          <td className="px-3 py-2">{item.productName ?? item.productId}</td>
                          <td className="px-3 py-2">{item.supplierName ?? item.supplierId}</td>
                          <td className="px-3 py-2 text-right">{item.quantity}</td>
                          <td className="px-3 py-2 text-right">{item.expectedPrice.toLocaleString('vi-VN')}đ</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {detail.status === 'PENDING_WAREHOUSE_DIRECTOR' && canReview && (
                <div className="flex gap-2 justify-end pt-2">
                  <button
                    onClick={() => openReject(detail.id)}
                    className="px-4 py-2 border border-red-200 text-red-600 rounded-lg hover:bg-red-50 text-sm font-medium"
                  >Từ chối</button>
                  <button
                    onClick={() => handleApprove(detail.id)}
                    disabled={actionLoading === detail.id}
                    className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm font-medium disabled:opacity-60"
                  >
                    {actionLoading === detail.id ? 'Đang xử lý...' : 'Xác nhận'}
                  </button>
                </div>
              )}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Reject dialog */}
      <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <DialogTitle>Từ chối phiếu yêu cầu</DialogTitle>
              <button onClick={() => setRejectOpen(false)} className="p-1 rounded hover:bg-slate-100"><X size={16} /></button>
            </div>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Lý do từ chối <span className="text-red-500">*</span></label>
              <textarea
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                rows={3}
                placeholder="Nhập lý do từ chối (ít nhất 5 ký tự)..."
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none resize-none"
              />
            </div>
            <div className="flex gap-2 justify-end">
              <button onClick={() => setRejectOpen(false)} className="px-4 py-2 border border-slate-200 rounded-lg text-sm hover:bg-slate-50">Hủy</button>
              <button
                onClick={handleReject}
                disabled={rejectReason.trim().length < 5 || rejectLoading}
                className="px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 disabled:opacity-60"
              >
                {rejectLoading ? 'Đang gửi...' : 'Xác nhận từ chối'}
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default ImportRequestListPage
