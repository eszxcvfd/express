import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, History, PackageCheck, Printer, XCircle } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader'
import { StatusBadge } from '../components/data/StatusBadge'
import { useAuthStore } from '../stores/auth.store'
import {
  completeInspection,
  confirmLabels,
  confirmWarehouseIn,
  createGr,
  getGoodsReceiptDetail,
  handleDefect,
  inspect,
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
import { useTranslation } from 'react-i18next'

type ItemRow = {
  id: string
  productName?: string
  expectedQuantity?: number
  actualQuantity?: number
  unit?: string
  plannedLocationCode?: string
  actualLocationCode?: string
}

type Detail = {
  id: string
  receiptCode: string
  status: string
  purchaseOrderCode?: string
  warehouseName?: string
  receiverName?: string
  receivedAt?: string
  signedByName?: string
  inspectionResult?: string
  defectDescription?: string
  resolution?: string
  items: ItemRow[]
}

const GoodsReceiptDetailPage: React.FC = () => {
  const { t } = useTranslation()
  const { id = '' } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const [loading, setLoading] = useState(false)
  const [detail, setDetail] = useState<Detail | null>(null)
  const [history, setHistory] = useState<any[]>([])

  // Dialog states
  const [inspectOpen, setInspectOpen] = useState(false)
  const [inspectResult, setInspectResult] = useState<'PASS' | 'DEFECT'>('PASS')
  const [inspectDesc, setInspectDesc] = useState('')

  const [resolveOpen, setResolveOpen] = useState(false)
  const [resolveAccept, setResolveAccept] = useState(true)
  const [resolveDesc, setResolveDesc] = useState('')

  const load = useCallback(async () => {
    if (!id) return
    setLoading(true)
    try {
      const [resDetail, resHistory] = await Promise.all([
        getGoodsReceiptDetail(id),
        getStatusHistory('goods_receipt', id)
      ])
      setDetail(resDetail as Detail)
      setHistory(resHistory.history)
    } catch (error: any) {
      console.error(error)
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    load()
  }, [load])

  const role = user?.role
  const isAdmin = role === 'system_administrator'
  const actions = useMemo(() => {
    const status = detail?.status
    if (!status) return [] as Array<{ label: string; onClick: () => Promise<void>; variant?: any }>

    const result: Array<{ label: string; onClick: () => Promise<void>; variant?: any }> = []
    
    if (status === 'UNDER_INSPECTION' && (role === 'quality_management_staff' || isAdmin)) {
      result.push({ label: t('actions.inspect', 'Kiểm tra hàng'), onClick: async () => setInspectOpen(true) })
    }
    
    if (status === 'HAS_DEFECTS' && (role === 'warehouse_director' || isAdmin)) {
      result.push({ label: t('actions.startProcessing', 'Tiến hành xử lý sai sót'), onClick: async () => { await handleDefect(id) } })
    }
    
    if (status === 'PROCESSING_WITH_SUPPLIER' && (role === 'warehouse_director' || isAdmin)) {
      result.push({ label: t('actions.resolveDefect', 'Hoàn tất xử lý'), onClick: async () => setResolveOpen(true) })
    }

    if (status === 'INSPECTION_PASSED' && (role === 'quality_management_staff' || isAdmin)) {
      result.push({ label: t('actions.sign', 'Ký nhận'), onClick: async () => { await sign(id) } })
    }
    
    if (status === 'SIGNED' && (role === 'quality_management_staff' || isAdmin)) {
      result.push({ label: t('actions.createGr', 'Tạo phiếu nhập kho'), onClick: async () => { 
        // Simple mock for now - in real app would show a form
        await createGr(id, { 
          items: detail?.items.map(it => ({ 
            productId: it.id, // This is mock, would need real product ID
            actualQuantity: it.expectedQuantity ?? 0,
            plannedLocationId: 'LOC-001' // Mock
          })) ?? [], 
          packages: [] 
        }) 
      } })
    }
    
    if (status === 'GR_CREATED' && (role === 'quality_management_staff' || isAdmin)) {
      result.push({ label: t('actions.confirmLabels', 'Xác nhận đã dán nhãn'), onClick: async () => { await confirmLabels(id) } })
    }
    
    if (status === 'LABELS_PRINTED' && (role === 'quality_management_staff' || isAdmin)) {
      result.push({ label: t('actions.completeInspection', 'Hoàn thành kiểm tra'), onClick: async () => { await completeInspection(id) } })
    }
    
    if (status === 'PENDING_WAREHOUSE_IN' && (role === 'warehouse_operator' || isAdmin)) {
      result.push({ label: t('actions.startWarehousing', 'Bắt đầu nhập kho'), onClick: async () => { await startWarehousing(id) } })
    }
    
    if (status === 'WAREHOUSING' && (role === 'warehouse_operator' || isAdmin)) {
      result.push({ label: t('actions.confirmWarehouseIn', 'Xác nhận nhập kho'), onClick: async () => { await confirmWarehouseIn(id, { itemUpdates: [] }) } })
    }

    return result
  }, [detail, role, id, t])

  const handleAction = async (action: () => Promise<void>) => {
    try {
      await action()
      await load()
    } catch (error: any) {
      alert(error?.response?.data?.error?.message ?? 'Thao tác thất bại')
    }
  }

  const onInspectSubmit = async () => {
    try {
      await inspect(id, { result: inspectResult, defectDescription: inspectDesc, inspectionResult: { note: inspectDesc } as any })
      setInspectOpen(false)
      await load()
    } catch (error: any) {
      alert(error?.response?.data?.error?.message ?? 'Cập nhật thất bại')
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

  return (
    <div className="space-y-6 pb-20">
      <button
        onClick={() => navigate('/goods-receipts')}
        className="inline-flex items-center gap-2 text-sm text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft size={16} /> {t('common.back', 'Quay lại')}
      </button>

      <PageHeader
        title={detail.receiptCode}
        description={t('goodsReceipt.detailTitle', 'Chi tiết phiếu nhập kho')}
        icon={<PackageCheck className="w-6 h-6" />}
      >
        <StatusBadge status={detail.status} />
      </PageHeader>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-6">
          {/* Main Info */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-white border border-slate-200 rounded-lg p-6 shadow-sm">
            <div>
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{t('goodsReceipt.purchaseOrder', 'Đơn đặt hàng')}</span>
              <p className="font-medium text-slate-900 mt-1">{detail.purchaseOrderCode ?? '—'}</p>
            </div>
            <div>
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{t('goodsReceipt.warehouse', 'Kho')}</span>
              <p className="font-medium text-slate-900 mt-1">{detail.warehouseName ?? '—'}</p>
            </div>
            <div>
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{t('goodsReceipt.receiver', 'Người tiếp nhận')}</span>
              <p className="font-medium text-slate-900 mt-1">{detail.receiverName ?? '—'}</p>
            </div>
            <div>
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{t('goodsReceipt.receivedAt', 'Thời gian tiếp nhận')}</span>
              <p className="font-medium text-slate-900 mt-1">{detail.receivedAt ? new Date(detail.receivedAt).toLocaleString('vi-VN') : '—'}</p>
            </div>
            {detail.signedByName && (
              <div>
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{t('goodsReceipt.signedBy', 'Người ký')}</span>
                <p className="font-medium text-slate-900 mt-1">{detail.signedByName}</p>
              </div>
            )}
            {detail.defectDescription && (
              <div className="md:col-span-2 p-3 bg-rose-50 border border-rose-100 rounded-md">
                <span className="text-xs font-semibold text-rose-600 uppercase tracking-wider">{t('goodsReceipt.defectDescription', 'Mô tả sai sót')}</span>
                <p className="text-sm text-rose-900 mt-1">{detail.defectDescription}</p>
              </div>
            )}
            {detail.resolution && (
              <div className="md:col-span-2 p-3 bg-emerald-50 border border-emerald-100 rounded-md">
                <span className="text-xs font-semibold text-emerald-600 uppercase tracking-wider">{t('goodsReceipt.resolution', 'Giải pháp')}</span>
                <p className="text-sm text-emerald-900 mt-1">{detail.resolution}</p>
              </div>
            )}
          </div>

          {/* Items Table */}
          <div className="bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center">
              <h3 className="font-semibold text-slate-900">{t('goodsReceipt.items', 'Danh sách hàng hóa')}</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="text-left px-6 py-3 font-medium uppercase tracking-wider">Sản phẩm</th>
                    <th className="text-right px-6 py-3 font-medium uppercase tracking-wider">SL dự kiến</th>
                    <th className="text-right px-6 py-3 font-medium uppercase tracking-wider">SL thực tế</th>
                    <th className="text-left px-6 py-3 font-medium uppercase tracking-wider">Vị trí dự kiến</th>
                    <th className="text-left px-6 py-3 font-medium uppercase tracking-wider">Vị trí thực tế</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {detail.items?.length > 0 ? (
                    detail.items.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="px-6 py-4 font-medium text-slate-900">{item.productName ?? '—'}</td>
                        <td className="px-6 py-4 text-right text-slate-600">{item.expectedQuantity ?? 0}</td>
                        <td className="px-6 py-4 text-right">
                          <span className={item.actualQuantity === item.expectedQuantity ? 'text-emerald-600 font-medium' : 'text-amber-600 font-medium'}>
                            {item.actualQuantity ?? 0} {item.unit ?? ''}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-slate-600">{item.plannedLocationCode ?? '—'}</td>
                        <td className="px-6 py-4 text-slate-600">{item.actualLocationCode ?? '—'}</td>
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
        </div>

        <div className="space-y-6">
          {/* Actions */}
          <div className="bg-white border border-slate-200 rounded-lg p-6 shadow-sm">
            <h3 className="font-semibold text-slate-900 mb-4">{t('common.actions', 'Thao tác')}</h3>
            <div className="flex flex-col gap-2">
              {actions.map((action) => (
                <Button
                  key={action.label}
                  onClick={() => handleAction(action.onClick)}
                  className="w-full justify-start"
                >
                  {action.label}
                </Button>
              ))}
              {detail.status === 'GR_CREATED' && (role === 'quality_management_staff' || isAdmin) && (
                <Button variant="outline" onClick={() => window.print()} className="w-full justify-start">
                  <Printer className="w-4 h-4 mr-2" /> {t('actions.printLabels', 'In nhãn decal')}
                </Button>
              )}
              {actions.length === 0 && (
                <p className="text-xs text-slate-400 text-center py-2 italic">Không có thao tác khả dụng</p>
              )}
            </div>
          </div>

          {/* History */}
          <div className="bg-white border border-slate-200 rounded-lg p-6 shadow-sm">
            <div className="flex items-center gap-2 mb-4">
              <History className="w-4 h-4 text-slate-400" />
              <h3 className="font-semibold text-slate-900">{t('common.history', 'Lịch sử thay đổi')}</h3>
            </div>
            <div className="relative space-y-6 before:absolute before:left-[11px] before:top-2 before:h-[calc(100%-16px)] before:w-px before:bg-slate-100">
              {history.map((h, i) => (
                <div key={h.id} className="relative pl-8">
                  <div className="absolute left-0 top-1 h-6 w-6 rounded-full border-2 border-white bg-slate-100 flex items-center justify-center">
                    <div className="h-2 w-2 rounded-full bg-slate-400" />
                  </div>
                  <div className="flex flex-col">
                    <span className="text-sm font-medium text-slate-900">{t(`actions.${h.action}`, String(h.action))}</span>
                    <span className="text-xs text-slate-500 mt-0.5">{h.actorName} ({t(`roles.${h.actorRole}`, h.actorRole)})</span>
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
      <Dialog open={inspectOpen} onOpenChange={setInspectOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cập nhật kết quả kiểm tra</DialogTitle>
            <DialogDescription>
              Vui lòng xác nhận chất lượng hàng hóa sau khi kiểm tra thực tế.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="flex gap-4">
              <button
                onClick={() => setInspectResult('PASS')}
                className={`flex-1 flex flex-col items-center gap-2 p-4 rounded-lg border-2 transition-all ${inspectResult === 'PASS' ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-slate-100 text-slate-500 hover:border-slate-200'}`}
              >
                <CheckCircle2 className={inspectResult === 'PASS' ? 'text-emerald-500' : 'text-slate-300'} />
                <span className="text-sm font-semibold">Đạt yêu cầu</span>
              </button>
              <button
                onClick={() => setInspectResult('DEFECT')}
                className={`flex-1 flex flex-col items-center gap-2 p-4 rounded-lg border-2 transition-all ${inspectResult === 'DEFECT' ? 'border-rose-500 bg-rose-50 text-rose-700' : 'border-slate-100 text-slate-500 hover:border-slate-200'}`}
              >
                <XCircle className={inspectResult === 'DEFECT' ? 'text-rose-500' : 'text-slate-300'} />
                <span className="text-sm font-semibold">Có sai sót</span>
              </button>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Ghi chú / Mô tả sai sót</label>
              <Input
                placeholder="Nhập chi tiết kết quả kiểm tra..."
                value={inspectDesc}
                onChange={(e) => setInspectDesc(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setInspectOpen(false)}>Hủy</Button>
            <Button onClick={onInspectSubmit}>Xác nhận</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={resolveOpen} onOpenChange={setResolveOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Hoàn tất xử lý sai sót</DialogTitle>
            <DialogDescription>
              Đưa ra quyết định cuối cùng sau khi đã làm việc với nhà cung cấp.
            </DialogDescription>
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
              <label className="text-sm font-medium">Giải pháp cụ thể</label>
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
