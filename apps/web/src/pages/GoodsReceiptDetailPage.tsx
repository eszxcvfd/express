import React, { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, History, PackageCheck, Printer, XCircle } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader'
import { StatusBadge } from '../components/data/StatusBadge'
import { useAuthStore } from '../stores/auth.store'
import {
  completeInspection,
  confirmLabels,
  getGoodsReceiptDetail,
  handleDefect,
  sign,
  startWarehousing,
  resolveDefect,
} from '../api/goodsReceipts'
import { getStatusHistory } from '../api/statusHistory'
import GoodsReceiptLabelPrint from '../components/print/GoodsReceiptLabelPrint'
import { Button } from '../components/ui/Button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../components/ui/Dialog'
import { Input } from '../components/ui/Input'
import { InspectDialog } from '../components/goodsReceipt/InspectDialog'
import { CreateGrDialog } from '../components/goodsReceipt/CreateGrDialog'
import { ConfirmWarehouseInDialog } from '../components/goodsReceipt/ConfirmWarehouseInDialog'

type Detail = {
  id: string
  receiptCode: string
  status: string
  purchaseOrderId?: string
  purchaseOrderCode?: string
  warehouseName?: string
  warehouseId?: string
  receiverName?: string
  receivedAt?: string
  signedByName?: string
  inspectionResult?: Record<string, unknown> | null
  defectDescription?: string | null
  resolution?: string | null
  items: Array<{
    id: string
    productId: string
    productName?: string
    expectedQuantity?: number
    actualQuantity?: number
    plannedLocationId?: string
    actualLocationId?: string | null
  }>
  poItems?: Array<{
    id: string
    productId: string
    productName?: string | null
    quantity: number
    unitPrice: number
  }>
  availableLocations?: Array<{ id: string; code: string }>
  packages?: Array<{ id: string; packageCode: string; productId: string; quantity: number; locationId: string; labelPrinted: boolean }>
}

const GoodsReceiptDetailPage: React.FC = () => {
  const { id = '' } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const [loading, setLoading] = useState(false)
  const [detail, setDetail] = useState<Detail | null>(null)
  const [history, setHistory] = useState<any[]>([])

  // Dialogs
  const [inspectOpen, setInspectOpen] = useState(false)
  const [createGrOpen, setCreateGrOpen] = useState(false)
  const [confirmWHOpen, setConfirmWHOpen] = useState(false)
  const [resolveOpen, setResolveOpen] = useState(false)
  const [resolveAccept, setResolveAccept] = useState(true)
  const [resolveDesc, setResolveDesc] = useState('')

  const load = useCallback(async () => {
    if (!id) return
    setLoading(true)
    try {
      const [resDetail, resHistory] = await Promise.all([
        getGoodsReceiptDetail(id),
        getStatusHistory('goods_receipt', id),
      ])
      setDetail(resDetail as Detail)
      setHistory(resHistory.history)
    } catch (error: any) {
      console.error(error)
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => { load() }, [load])

  const role = user?.role
  const isAdmin = role === 'system_administrator'

  const handleAction = async (action: () => Promise<void>) => {
    try {
      await action()
      await load()
    } catch (error: any) {
      alert(error?.response?.data?.error?.message ?? 'Thao tác thất bại')
    }
  }

  const onResolveSubmit = async () => {
    try {
      await resolveDefect(id, { resolution: resolveDesc, acceptGoods: resolveAccept })
      setResolveOpen(false)
      await load()
    } catch (error: any) {
      alert(error?.response?.data?.error?.message ?? 'Cập nhật thất bại')
    }
  }

  if (loading && !detail) {
    return <div className="py-12 text-center text-slate-400">Đang tải...</div>
  }
  if (!detail) {
    return <div className="py-12 text-center text-slate-400">Không tìm thấy phiếu nhập kho</div>
  }

  const status = detail.status
  const isQC = role === 'quality_management_staff' || isAdmin
  const isDirector = role === 'warehouse_director' || isAdmin
  const isOperator = role === 'warehouse_operator' || isAdmin

  // Status-step progress bar
  const STEPS = [
    { key: 'UNDER_INSPECTION', label: 'Kiểm tra hàng' },
    { key: 'INSPECTION_PASSED', label: 'Đạt yêu cầu' },
    { key: 'SIGNED', label: 'Đã ký nhận' },
    { key: 'GR_CREATED', label: 'Tạo phiếu' },
    { key: 'LABELS_PRINTED', label: 'Dán nhãn' },
    { key: 'PENDING_WAREHOUSE_IN', label: 'Chờ nhập kho' },
    { key: 'WAREHOUSING', label: 'Đang nhập' },
    { key: 'COMPLETED', label: 'Hoàn thành' },
  ]
  const defectStatuses = ['HAS_DEFECTS', 'PROCESSING_WITH_SUPPLIER']
  const isDefect = defectStatuses.includes(status)
  const stepIdx = STEPS.findIndex(s => s.key === status)

  return (
    <div className="space-y-6 pb-20">
      <button
        onClick={() => navigate('/goods-receipts')}
        className="inline-flex items-center gap-2 text-sm text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft size={16} /> Quay lại danh sách
      </button>

      <PageHeader
        title={detail.receiptCode}
        description="Chi tiết phiếu nhập kho"
        icon={<PackageCheck className="w-6 h-6" />}
      >
        <StatusBadge status={detail.status} />
      </PageHeader>

      {/* Progress bar */}
      {!isDefect && (
        <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm">
          <div className="flex items-center gap-0">
            {STEPS.map((step, i) => (
              <React.Fragment key={step.key}>
                <div className="flex flex-col items-center gap-1 flex-1">
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border-2 ${i < stepIdx ? 'bg-emerald-500 border-emerald-500 text-white' : i === stepIdx ? 'bg-blue-500 border-blue-500 text-white' : 'bg-white border-slate-200 text-slate-400'}`}>
                    {i < stepIdx ? '✓' : i + 1}
                  </div>
                  <span className={`text-[10px] text-center leading-tight ${i === stepIdx ? 'text-blue-600 font-semibold' : i < stepIdx ? 'text-emerald-600' : 'text-slate-400'}`}>{step.label}</span>
                </div>
                {i < STEPS.length - 1 && (
                  <div className={`h-0.5 flex-1 mb-4 ${i < stepIdx ? 'bg-emerald-400' : 'bg-slate-200'}`} />
                )}
              </React.Fragment>
            ))}
          </div>
        </div>
      )}

      {isDefect && (
        <div className="bg-rose-50 border border-rose-200 rounded-lg p-4 flex items-center gap-3">
          <XCircle className="w-5 h-5 text-rose-500 shrink-0" />
          <div>
            <p className="font-semibold text-rose-800">{status === 'HAS_DEFECTS' ? 'Phát hiện sai sót - Chờ xử lý' : 'Đang xử lý sai sót với nhà cung cấp'}</p>
            {detail.defectDescription && <p className="text-sm text-rose-700 mt-1">{detail.defectDescription}</p>}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-6">
          {/* Main info */}
          <div className="grid grid-cols-2 gap-4 bg-white border border-slate-200 rounded-lg p-6 shadow-sm">
            <div>
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Đơn đặt hàng</span>
              <p className="font-medium text-slate-900 mt-1">{(detail as any).purchaseOrderCode ?? detail.purchaseOrderId ?? '—'}</p>
            </div>
            <div>
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Kho nhập</span>
              <p className="font-medium text-slate-900 mt-1">{detail.warehouseName ?? detail.warehouseId ?? '—'}</p>
            </div>
            <div>
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Người tiếp nhận</span>
              <p className="font-medium text-slate-900 mt-1">{detail.receiverName ?? '—'}</p>
            </div>
            <div>
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Thời gian tiếp nhận</span>
              <p className="font-medium text-slate-900 mt-1">{detail.receivedAt ? new Date(detail.receivedAt).toLocaleString('vi-VN') : '—'}</p>
            </div>
            {detail.signedByName && (
              <div>
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Người ký nhận</span>
                <p className="font-medium text-slate-900 mt-1">{detail.signedByName}</p>
              </div>
            )}
            {detail.inspectionResult && (
              <div className="col-span-2">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Kết quả kiểm tra</span>
                <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
                  {Object.entries(detail.inspectionResult).map(([k, v]) => (
                    <div key={k} className="bg-slate-50 rounded p-2">
                      <span className="text-slate-500 text-xs">{k}</span>
                      <p className="font-medium text-slate-800">{String(v)}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {detail.resolution && (
              <div className="col-span-2 p-3 bg-emerald-50 border border-emerald-100 rounded-md">
                <span className="text-xs font-semibold text-emerald-600 uppercase tracking-wider">Kết quả xử lý sai sót</span>
                <p className="text-sm text-emerald-900 mt-1">{detail.resolution}</p>
              </div>
            )}
          </div>

          {/* Items table */}
          <div className="bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-semibold text-slate-900">Danh sách hàng hóa</h3>
              {detail.items?.length === 0 && (detail.poItems?.length ?? 0) > 0 && (
                <span className="text-xs text-amber-600 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">Từ đơn đặt hàng — chưa có GR items</span>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="text-left px-6 py-3 font-medium">Sản phẩm</th>
                    <th className="text-right px-6 py-3 font-medium">SL đặt hàng</th>
                    <th className="text-right px-6 py-3 font-medium">SL thực tế</th>
                    <th className="text-left px-6 py-3 font-medium">Vị trí dự kiến</th>
                    <th className="text-left px-6 py-3 font-medium">Vị trí thực tế</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {detail.items?.length > 0 ? (
                    detail.items.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/50">
                        <td className="px-6 py-4 font-medium text-slate-900">{item.productName ?? item.productId}</td>
                        <td className="px-6 py-4 text-right text-slate-600">{item.expectedQuantity ?? 0}</td>
                        <td className="px-6 py-4 text-right">
                          <span className={item.actualQuantity === item.expectedQuantity ? 'text-emerald-600 font-medium' : 'text-amber-600 font-medium'}>
                            {item.actualQuantity ?? 0}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-slate-600">{item.plannedLocationId ?? '—'}</td>
                        <td className="px-6 py-4 text-slate-600">{item.actualLocationId ?? '—'}</td>
                      </tr>
                    ))
                  ) : (detail.poItems?.length ?? 0) > 0 ? (
                    // Hiển thị sản phẩm từ PO khi chưa có GR items (giai đoạn UNDER_INSPECTION/INSPECTION_PASSED)
                    detail.poItems!.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/50">
                        <td className="px-6 py-4 font-medium text-slate-900">{item.productName ?? item.productId}</td>
                        <td className="px-6 py-4 text-right text-slate-600">{item.quantity}</td>
                        <td className="px-6 py-4 text-right text-slate-400">—</td>
                        <td className="px-6 py-4 text-slate-400">—</td>
                        <td className="px-6 py-4 text-slate-400">—</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={5} className="px-6 py-12 text-center text-slate-400">Chưa có danh sách hàng hóa</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Packages */}
          {(detail.packages?.length ?? 0) > 0 && (
            <div className="bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100">
                <h3 className="font-semibold text-slate-900">Kiện hàng & Nhãn decal</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="text-left px-6 py-3 font-medium">Mã kiện</th>
                      <th className="text-left px-6 py-3 font-medium">Sản phẩm</th>
                      <th className="text-right px-6 py-3 font-medium">Số lượng</th>
                      <th className="text-left px-6 py-3 font-medium">Vị trí</th>
                      <th className="text-center px-6 py-3 font-medium">Đã dán nhãn</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {detail.packages!.map((pkg) => (
                      <tr key={pkg.id} className="hover:bg-slate-50/50">
                        <td className="px-6 py-3 font-mono text-xs text-slate-700">{pkg.packageCode}</td>
                        <td className="px-6 py-3 text-slate-900">{pkg.productId}</td>
                        <td className="px-6 py-3 text-right text-slate-600">{pkg.quantity}</td>
                        <td className="px-6 py-3 text-slate-600">{pkg.locationId}</td>
                        <td className="px-6 py-3 text-center">
                          {pkg.labelPrinted ? <CheckCircle2 className="w-4 h-4 text-emerald-500 inline" /> : <span className="text-slate-300">—</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Actions */}
          <div className="bg-white border border-slate-200 rounded-lg p-6 shadow-sm">
            <h3 className="font-semibold text-slate-900 mb-4">Thao tác</h3>
            <div className="flex flex-col gap-2">

              {status === 'UNDER_INSPECTION' && isQC && (
                <Button className="w-full justify-start" onClick={() => setInspectOpen(true)}>
                  Kiểm tra hàng hóa
                </Button>
              )}

              {status === 'HAS_DEFECTS' && isDirector && (
                <Button className="w-full justify-start" onClick={() => handleAction(() => handleDefect(id))}>
                  Tiến hành xử lý sai sót
                </Button>
              )}

              {status === 'PROCESSING_WITH_SUPPLIER' && isDirector && (
                <Button className="w-full justify-start" onClick={() => setResolveOpen(true)}>
                  Hoàn tất xử lý sai sót
                </Button>
              )}

              {status === 'INSPECTION_PASSED' && isQC && (
                <Button className="w-full justify-start" onClick={() => handleAction(() => sign(id))}>
                  Ký nhận hàng
                </Button>
              )}

              {status === 'SIGNED' && isQC && (
                <Button className="w-full justify-start" onClick={() => setCreateGrOpen(true)}>
                  Tạo phiếu nhập kho
                </Button>
              )}

              {status === 'GR_CREATED' && isQC && (
                <>
                  <Button variant="outline" className="w-full justify-start" onClick={() => window.print()}>
                    <Printer className="w-4 h-4 mr-2" /> In nhãn decal
                  </Button>
                  <Button className="w-full justify-start" onClick={() => handleAction(() => confirmLabels(id))}>
                    Xác nhận đã dán nhãn
                  </Button>
                </>
              )}

              {status === 'LABELS_PRINTED' && isQC && (
                <Button className="w-full justify-start" onClick={() => handleAction(() => completeInspection(id))}>
                  Hoàn thành kiểm tra (bàn giao Vận hành)
                </Button>
              )}

              {status === 'PENDING_WAREHOUSE_IN' && isOperator && (
                <Button className="w-full justify-start" onClick={() => handleAction(() => startWarehousing(id))}>
                  Bắt đầu nhập kho
                </Button>
              )}

              {status === 'WAREHOUSING' && isOperator && (
                <Button className="w-full justify-start" onClick={() => setConfirmWHOpen(true)}>
                  Xác nhận nhập kho hoàn tất
                </Button>
              )}

              {['COMPLETED', 'CANCELLED'].includes(status) && (
                <p className="text-xs text-slate-400 text-center py-2 italic">
                  {status === 'COMPLETED' ? '✓ Phiếu đã hoàn thành' : '✕ Phiếu đã hủy'}
                </p>
              )}
            </div>
          </div>

          {/* History */}
          <div className="bg-white border border-slate-200 rounded-lg p-6 shadow-sm">
            <div className="flex items-center gap-2 mb-4">
              <History className="w-4 h-4 text-slate-400" />
              <h3 className="font-semibold text-slate-900">Lịch sử thay đổi</h3>
            </div>
            <div className="relative space-y-4 before:absolute before:left-[11px] before:top-2 before:h-[calc(100%-16px)] before:w-px before:bg-slate-100">
              {history.map((h) => (
                <div key={h.id} className="relative pl-8">
                  <div className="absolute left-0 top-1 h-6 w-6 rounded-full border-2 border-white bg-slate-100 flex items-center justify-center">
                    <div className="h-2 w-2 rounded-full bg-slate-400" />
                  </div>
                  <div className="flex flex-col">
                    <span className="text-sm font-medium text-slate-900">{h.action}</span>
                    <span className="text-xs text-slate-500 mt-0.5">{h.actorName} ({h.actorRole})</span>
                    <span className="text-[10px] text-slate-400 mt-1">{new Date(h.createdAt).toLocaleString('vi-VN')}</span>
                    {h.reason && <p className="mt-2 text-xs text-slate-600 bg-slate-50 p-2 rounded border border-slate-100 italic">"{h.reason}"</p>}
                  </div>
                </div>
              ))}
              {history.length === 0 && <p className="text-xs text-slate-400 text-center py-2">Chưa có lịch sử</p>}
            </div>
          </div>
        </div>
      </div>

      {/* Dialogs */}
      <InspectDialog id={id} open={inspectOpen} onClose={() => setInspectOpen(false)} onDone={load} poItems={detail.poItems} />

      {createGrOpen && (
        <CreateGrDialog
          id={id}
          items={detail.items}
          poItems={detail.poItems}
          availableLocations={detail.availableLocations}
          open={createGrOpen}
          onClose={() => setCreateGrOpen(false)}
          onDone={load}
        />
      )}

      {confirmWHOpen && (
        <ConfirmWarehouseInDialog
          id={id}
          items={detail.items}
          open={confirmWHOpen}
          onClose={() => setConfirmWHOpen(false)}
          onDone={load}
        />
      )}

      <Dialog open={resolveOpen} onOpenChange={setResolveOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Hoàn tất xử lý sai sót</DialogTitle>
            <DialogDescription>Đưa ra quyết định cuối cùng sau khi đã làm việc với nhà cung cấp.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="flex gap-4">
              <button
                onClick={() => setResolveAccept(true)}
                className={`flex-1 flex flex-col items-center gap-2 p-4 rounded-lg border-2 transition-all ${resolveAccept ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-slate-100 text-slate-500 hover:border-slate-200'}`}
              >
                <CheckCircle2 className={resolveAccept ? 'text-emerald-500' : 'text-slate-300'} />
                <span className="text-sm font-semibold">Chấp nhận nhập kho</span>
              </button>
              <button
                onClick={() => setResolveAccept(false)}
                className={`flex-1 flex flex-col items-center gap-2 p-4 rounded-lg border-2 transition-all ${!resolveAccept ? 'border-rose-500 bg-rose-50 text-rose-700' : 'border-slate-100 text-slate-500 hover:border-slate-200'}`}
              >
                <XCircle className={!resolveAccept ? 'text-rose-500' : 'text-slate-300'} />
                <span className="text-sm font-semibold">Trả hàng / Hủy phiếu</span>
              </button>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Giải pháp cụ thể (tối thiểu 10 ký tự)</label>
              <Input
                placeholder="Nhập nội dung giải pháp đã thỏa thuận..."
                value={resolveDesc}
                onChange={(e) => setResolveDesc(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setResolveOpen(false)}>Hủy</Button>
            <Button onClick={onResolveSubmit}>Xác nhận</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <GoodsReceiptLabelPrint id={detail.id} />
    </div>
  )
}

export default GoodsReceiptDetailPage
