import React, { useState, useEffect, useCallback } from 'react'
import { ColumnDef } from '@tanstack/react-table'
import {
  fetchImportPlans, fetchImportPlanDetail, createImportPlan,
  submitImportPlan, approveImportPlan, rejectImportPlan,
  fetchWarehouses, fetchSuppliers, fetchSupplierProducts,
  ImportPlan, ImportPlanDetail, Warehouse, Supplier, SupplierProduct,
} from '../api/importPlans'
import { PageHeader } from '../components/ui/PageHeader'
import { DataTable } from '../components/data/DataTable'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/ui/Dialog'
import { ClipboardList, X, Plus, Trash2 } from 'lucide-react'
import { format } from 'date-fns'
import { vi } from 'date-fns/locale'
import { useAuthStore } from '../stores/auth.store'

const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Nháp',
  PENDING_ACCOUNTING: 'Chờ kế toán xác nhận',
  ACCOUNTING_APPROVED: 'Kế toán đã xác nhận',
  ACCOUNTING_REJECTED: 'Kế toán từ chối',
}

const STATUS_COLORS: Record<string, string> = {
  DRAFT: 'bg-slate-100 text-slate-700 border-slate-200',
  PENDING_ACCOUNTING: 'bg-yellow-50 text-yellow-700 border-yellow-200',
  ACCOUNTING_APPROVED: 'bg-green-50 text-green-700 border-green-100',
  ACCOUNTING_REJECTED: 'bg-red-50 text-red-700 border-red-100',
}

const StatusBadge: React.FC<{ status: string }> = ({ status }) => (
  <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${STATUS_COLORS[status] ?? 'bg-gray-50 text-gray-600 border-gray-200'}`}>
    {STATUS_LABELS[status] ?? status}
  </span>
)

const LIMIT = 20

interface PlanItem {
  supplierId: string
  productId: string
  quantity: number
  expectedPrice: number
  notes: string
  supplierProducts: SupplierProduct[]
}

const EMPTY_ITEM = (): PlanItem => ({
  supplierId: '', productId: '', quantity: 1, expectedPrice: 0, notes: '', supplierProducts: [],
})

const ImportPlanListPage: React.FC = () => {
  const user = useAuthStore((s) => s.user)
  const isAccounting = user?.role === 'accounting_staff' || user?.role === 'system_administrator'
  const isQuality = user?.role === 'quality_management_staff' || user?.role === 'system_administrator'

  const [plans, setPlans] = useState<ImportPlan[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [offset, setOffset] = useState(0)
  const [statusFilter, setStatusFilter] = useState(
    isAccounting && !isQuality ? 'PENDING_ACCOUNTING' : ''
  )

  // Detail modal
  const [detailOpen, setDetailOpen] = useState(false)
  const [detail, setDetail] = useState<ImportPlanDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)

  // Reject modal
  const [rejectOpen, setRejectOpen] = useState(false)
  const [rejectTarget, setRejectTarget] = useState<string | null>(null)
  const [rejectReason, setRejectReason] = useState('')
  const [rejectLoading, setRejectLoading] = useState(false)

  // Create modal
  const [createOpen, setCreateOpen] = useState(false)
  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [form, setForm] = useState({ warehouseId: '', expectedDate: '', periodNote: '' })
  const [items, setItems] = useState<PlanItem[]>([EMPTY_ITEM()])
  const [createLoading, setCreateLoading] = useState(false)
  const [createError, setCreateError] = useState('')

  // Submit state
  const [actionLoading, setActionLoading] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const r = await fetchImportPlans({ status: statusFilter || undefined, limit: LIMIT, offset })
      setPlans(r.plans)
      setTotal(r.total)
    } catch { /* ignore */ } finally { setLoading(false) }
  }, [statusFilter, offset])

  useEffect(() => { load() }, [load])

  const openDetail = async (plan: ImportPlan) => {
    setDetailOpen(true)
    setDetailLoading(true)
    try { setDetail(await fetchImportPlanDetail(plan.id)) }
    catch { /* ignore */ } finally { setDetailLoading(false) }
  }

  const handleSubmit = async (planId: string) => {
    if (!confirm('Gửi kế hoạch cho kế toán xác nhận?')) return
    setActionLoading(planId)
    try {
      await submitImportPlan(planId)
      await load()
      setDetailOpen(false)
    } catch (err: any) {
      alert(err?.response?.data?.error?.message ?? 'Lỗi gửi kế hoạch')
    } finally { setActionLoading(null) }
  }

  const handleApprove = async (planId: string) => {
    if (!confirm('Xác nhận duyệt kế hoạch này?')) return
    setActionLoading(planId)
    try {
      await approveImportPlan(planId)
      await load()
      setDetailOpen(false)
    } catch (err: any) {
      alert(err?.response?.data?.error?.message ?? 'Lỗi duyệt kế hoạch')
    } finally { setActionLoading(null) }
  }

  const openReject = (planId: string) => {
    setRejectTarget(planId)
    setRejectReason('')
    setRejectOpen(true)
  }

  const handleReject = async () => {
    if (!rejectTarget || rejectReason.trim().length < 5) return
    setRejectLoading(true)
    try {
      await rejectImportPlan(rejectTarget, rejectReason.trim())
      setRejectOpen(false)
      await load()
      setDetailOpen(false)
    } catch (err: any) {
      alert(err?.response?.data?.error?.message ?? 'Lỗi từ chối')
    } finally { setRejectLoading(false) }
  }

  // Create form
  const openCreate = async () => {
    setCreateError('')
    setForm({ warehouseId: '', expectedDate: '', periodNote: '' })
    setItems([EMPTY_ITEM()])
    setCreateOpen(true)
    try {
      const [ws, ss] = await Promise.all([fetchWarehouses(), fetchSuppliers()])
      setWarehouses(ws)
      setSuppliers(ss)
    } catch { /* ignore */ }
  }

  const updateItem = async (idx: number, field: keyof PlanItem, value: string | number) => {
    const next = [...items]
    ;(next[idx] as any)[field] = value
    if (field === 'supplierId' && typeof value === 'string' && value) {
      try {
        next[idx].supplierProducts = await fetchSupplierProducts(value)
        next[idx].productId = ''
        next[idx].expectedPrice = 0
      } catch { next[idx].supplierProducts = [] }
    }
    if (field === 'productId' && typeof value === 'string' && value) {
      const sp = next[idx].supplierProducts.find((p) => p.productId === value)
      if (sp) next[idx].expectedPrice = sp.priceAtSupplier
    }
    setItems(next)
  }

  const handleCreate = async () => {
    if (!form.warehouseId || !form.expectedDate || items.some((i) => !i.supplierId || !i.productId || i.quantity < 1)) {
      setCreateError('Vui lòng điền đầy đủ thông tin kho, ngày nhập và tất cả dòng hàng hóa.')
      return
    }
    setCreateLoading(true)
    setCreateError('')
    try {
      await createImportPlan({
        warehouseId: form.warehouseId,
        expectedDate: form.expectedDate, // already YYYY-MM-DD from <input type="date">
        periodNote: form.periodNote || undefined,
        items: items.map((i) => ({
          supplierId: i.supplierId, productId: i.productId,
          quantity: Number(i.quantity), expectedPrice: Number(i.expectedPrice),
          notes: i.notes || undefined,
        })),
      })
      setCreateOpen(false)
      await load()
    } catch (err: any) {
      setCreateError(err?.response?.data?.error?.message ?? 'Lỗi tạo kế hoạch')
    } finally { setCreateLoading(false) }
  }

  const FILTER_TABS = [
    { key: '', label: 'Tất cả' },
    { key: 'DRAFT', label: 'Nháp' },
    { key: 'PENDING_ACCOUNTING', label: 'Chờ xác nhận' },
    { key: 'ACCOUNTING_APPROVED', label: 'Đã xác nhận' },
    { key: 'ACCOUNTING_REJECTED', label: 'Từ chối' },
  ]

  const columns: ColumnDef<ImportPlan>[] = [
    { accessorKey: 'planCode', header: 'Mã kế hoạch' },
    { accessorKey: 'creatorName', header: 'Người lập', cell: ({ row }) => row.original.creatorName ?? '—' },
    {
      accessorKey: 'expectedDate', header: 'Kỳ đặt hàng',
      cell: ({ row }) => format(new Date(row.original.expectedDate), 'dd/MM/yyyy', { locale: vi }),
    },
    { accessorKey: 'status', header: 'Trạng thái', cell: ({ row }) => <StatusBadge status={row.original.status} /> },
    {
      id: 'action', header: '',
      cell: ({ row }) => (
        <button
          onClick={(e) => { e.stopPropagation(); openDetail(row.original) }}
          className="text-blue-600 hover:underline text-sm"
        >Xem</button>
      ),
    },
  ]

  const totalPages = Math.ceil(total / LIMIT)
  const currentPage = Math.floor(offset / LIMIT) + 1

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kế hoạch đặt hàng"
        description="Quản lý kế hoạch đặt hàng theo kỳ"
        icon={<ClipboardList className="w-6 h-6" />}
      >
        {isQuality && (
          <button
            onClick={openCreate}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm font-medium transition-colors"
          >
            <Plus size={16} /> Tạo kế hoạch đặt hàng
          </button>
        )}
      </PageHeader>

      {/* Filter tabs */}
      <div className="flex gap-1 flex-wrap border-b border-slate-200 pb-px">
        {FILTER_TABS.map((tab) => (
          <button
            key={tab.key}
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
        if (row) { const idx = Number(row.getAttribute('data-row')); if (!isNaN(idx) && plans[idx]) openDetail(plans[idx]) }
      }}>
        <DataTable
          columns={columns} data={plans} isLoading={loading}
          emptyState={<div className="py-8 text-center text-slate-400">Không có kế hoạch nào</div>}
        />
      </div>

      {total > LIMIT && (
        <div className="flex items-center justify-between text-sm text-slate-600">
          <span>Trang {currentPage} / {totalPages} ({total} kế hoạch)</span>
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
              <DialogTitle>Chi tiết kế hoạch</DialogTitle>
              <button onClick={() => setDetailOpen(false)} className="p-1 rounded hover:bg-slate-100"><X size={16} /></button>
            </div>
          </DialogHeader>
          {detailLoading ? (
            <div className="py-12 text-center text-slate-400">Đang tải...</div>
          ) : detail ? (
            <div className="space-y-4 pt-2">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div><span className="text-slate-500">Mã kế hoạch</span><p className="font-semibold">{detail.plan.planCode}</p></div>
                <div><span className="text-slate-500">Trạng thái</span><p><StatusBadge status={detail.plan.status} /></p></div>
                <div><span className="text-slate-500">Người lập</span><p>{detail.plan.creatorName ?? '—'}</p></div>
                <div><span className="text-slate-500">Kỳ đặt hàng</span><p>{format(new Date(detail.plan.expectedDate), 'dd/MM/yyyy', { locale: vi })}</p></div>
                {detail.plan.periodNote && (
                  <div className="col-span-2"><span className="text-slate-500">Ghi chú kỳ</span><p>{detail.plan.periodNote}</p></div>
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

              {/* Actions */}
              <div className="flex gap-2 pt-2 justify-end">
                {isQuality && detail.plan.status === 'DRAFT' && (
                  <button
                    onClick={() => handleSubmit(detail.plan.id)}
                    disabled={actionLoading === detail.plan.id}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm font-medium disabled:opacity-60"
                  >
                    {actionLoading === detail.plan.id ? 'Đang gửi...' : 'Gửi kế toán xác nhận'}
                  </button>
                )}
                {isAccounting && detail.plan.status === 'PENDING_ACCOUNTING' && (
                  <>
                    <button
                      onClick={() => openReject(detail.plan.id)}
                      className="px-4 py-2 border border-red-200 text-red-600 rounded-lg hover:bg-red-50 text-sm font-medium"
                    >Từ chối</button>
                    <button
                      onClick={() => handleApprove(detail.plan.id)}
                      disabled={actionLoading === detail.plan.id}
                      className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm font-medium disabled:opacity-60"
                    >
                      {actionLoading === detail.plan.id ? 'Đang xử lý...' : 'Xác nhận'}
                    </button>
                  </>
                )}
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Reject dialog */}
      <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <DialogTitle>Từ chối kế hoạch</DialogTitle>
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

      {/* Create dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <DialogTitle>Tạo kế hoạch đặt hàng</DialogTitle>
              <button onClick={() => setCreateOpen(false)} className="p-1 rounded hover:bg-slate-100"><X size={16} /></button>
            </div>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            {createError && (
              <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-2 text-sm">{createError}</div>
            )}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Kho nhập <span className="text-red-500">*</span></label>
                <select
                  value={form.warehouseId}
                  onChange={(e) => setForm({ ...form, warehouseId: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                >
                  <option value="">-- Chọn kho --</option>
                  {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Kỳ đặt hàng <span className="text-red-500">*</span></label>
                <input
                  type="date"
                  value={form.expectedDate}
                  min={new Date().toISOString().split('T')[0]}
                  onChange={(e) => setForm({ ...form, expectedDate: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-sm font-medium text-slate-700 mb-1">Ghi chú kỳ</label>
                <input
                  type="text"
                  value={form.periodNote}
                  onChange={(e) => setForm({ ...form, periodNote: e.target.value })}
                  placeholder="VD: Kỳ tháng 6/2026"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-sm font-medium text-slate-700">Danh sách hàng hóa <span className="text-red-500">*</span></h4>
                <button
                  onClick={() => setItems([...items, EMPTY_ITEM()])}
                  className="flex items-center gap-1 text-blue-600 hover:text-blue-700 text-sm font-medium"
                >
                  <Plus size={14} /> Thêm dòng
                </button>
              </div>
              <div className="space-y-3">
                {items.map((item, idx) => (
                  <div key={idx} className="border border-slate-200 rounded-lg p-3 grid grid-cols-12 gap-2 items-end">
                    <div className="col-span-3">
                      <label className="block text-xs text-slate-500 mb-1">Nhà cung cấp</label>
                      <select
                        value={item.supplierId}
                        onChange={(e) => updateItem(idx, 'supplierId', e.target.value)}
                        className="w-full border border-slate-300 rounded px-2 py-1.5 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                      >
                        <option value="">-- NCC --</option>
                        {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                      </select>
                    </div>
                    <div className="col-span-4">
                      <label className="block text-xs text-slate-500 mb-1">Sản phẩm</label>
                      <select
                        value={item.productId}
                        onChange={(e) => updateItem(idx, 'productId', e.target.value)}
                        disabled={!item.supplierId}
                        className="w-full border border-slate-300 rounded px-2 py-1.5 text-sm focus:ring-2 focus:ring-blue-500 outline-none disabled:bg-slate-50"
                      >
                        <option value="">-- Sản phẩm --</option>
                        {item.supplierProducts.map((p) => (
                          <option key={p.productId} value={p.productId}>{p.productName} ({p.sku})</option>
                        ))}
                      </select>
                    </div>
                    <div className="col-span-2">
                      <label className="block text-xs text-slate-500 mb-1">Số lượng</label>
                      <input
                        type="number" min={1} value={item.quantity}
                        onChange={(e) => updateItem(idx, 'quantity', Number(e.target.value))}
                        className="w-full border border-slate-300 rounded px-2 py-1.5 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="block text-xs text-slate-500 mb-1">Đơn giá (đ)</label>
                      <input
                        type="number" min={0} value={item.expectedPrice}
                        onChange={(e) => updateItem(idx, 'expectedPrice', Number(e.target.value))}
                        className="w-full border border-slate-300 rounded px-2 py-1.5 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                      />
                    </div>
                    <div className="col-span-1 flex justify-end">
                      <button
                        onClick={() => setItems(items.filter((_, i) => i !== idx))}
                        disabled={items.length === 1}
                        className="p-1.5 text-red-400 hover:text-red-600 disabled:opacity-30"
                      ><Trash2 size={14} /></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex gap-2 justify-end pt-2">
              <button onClick={() => setCreateOpen(false)} className="px-4 py-2 border border-slate-200 rounded-lg text-sm hover:bg-slate-50">Hủy</button>
              <button
                onClick={handleCreate}
                disabled={createLoading}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-60"
              >
                {createLoading ? 'Đang tạo...' : 'Lưu nháp'}
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default ImportPlanListPage
