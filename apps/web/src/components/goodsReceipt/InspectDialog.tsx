import React, { useEffect, useState } from 'react'
import { CheckCircle2, XCircle } from 'lucide-react'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../ui/Dialog'
import { inspect } from '../../api/goodsReceipts'

interface PoItem {
  id: string
  productId: string
  productName?: string | null
  quantity: number
}

interface Props {
  id: string
  open: boolean
  onClose: () => void
  onDone: () => void
  poItems?: PoItem[]
}

export const InspectDialog: React.FC<Props> = ({ id, open, onClose, onDone, poItems = [] }) => {
  const [result, setResult] = useState<'PASS' | 'DEFECT'>('PASS')
  const [exterior, setExterior] = useState('Tốt')
  const [quantityDelivery, setQuantityDelivery] = useState('')
  const [quality, setQuality] = useState('Đạt')
  const [packaging, setPackaging] = useState('Nguyên đai nguyên kiện')
  const [defectDescription, setDefectDescription] = useState('')
  const [loading, setLoading] = useState(false)

  // Tổng số lượng từ PO
  const totalPoQty = poItems.reduce((s, i) => s + i.quantity, 0)

  // Auto-fill quantityDelivery từ PO khi mở dialog
  useEffect(() => {
    if (open && totalPoQty > 0) {
      setQuantityDelivery(String(totalPoQty))
    }
  }, [open, totalPoQty])

  const handleSubmit = async () => {
    if (!quantityDelivery) {
      alert('Vui lòng nhập số lượng theo phiếu giao hàng')
      return
    }
    if (result === 'DEFECT' && defectDescription.trim().length < 10) {
      alert('Mô tả sai sót phải có ít nhất 10 ký tự')
      return
    }
    setLoading(true)
    try {
      await inspect(id, {
        result,
        inspectionResult: {
          exterior,
          quantityDelivery: Number(quantityDelivery),
          quantityPo: totalPoQty,
          quality,
          packaging,
        },
        defectDescription: result === 'DEFECT' ? defectDescription : undefined,
      })
      onDone()
      onClose()
    } catch (e: any) {
      alert(e?.response?.data?.error?.message ?? 'Thao tác thất bại')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Kiểm tra hàng hóa</DialogTitle>
          <DialogDescription>Ghi nhận kết quả kiểm tra ngoại quan, số lượng và chất lượng hàng hóa.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          {/* Danh sách sản phẩm từ PO */}
          {poItems.length > 0 && (
            <div className="rounded-md border border-slate-200 overflow-hidden">
              <div className="bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-500 uppercase tracking-wider border-b border-slate-200">
                Sản phẩm theo đơn đặt hàng
              </div>
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-slate-500">
                  <tr>
                    <th className="text-left px-3 py-2 font-medium">Sản phẩm</th>
                    <th className="text-right px-3 py-2 font-medium">SL đặt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {poItems.map(item => (
                    <tr key={item.id}>
                      <td className="px-3 py-2 text-slate-800">{item.productName ?? item.productId}</td>
                      <td className="px-3 py-2 text-right font-medium text-slate-700">{item.quantity}</td>
                    </tr>
                  ))}
                  <tr className="bg-blue-50">
                    <td className="px-3 py-2 text-xs font-semibold text-blue-700">Tổng cộng</td>
                    <td className="px-3 py-2 text-right text-sm font-bold text-blue-700">{totalPoQty}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          <div className="flex gap-3">
            <button
              onClick={() => setResult('PASS')}
              className={`flex-1 flex flex-col items-center gap-2 p-4 rounded-lg border-2 transition-all ${result === 'PASS' ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-slate-100 text-slate-400 hover:border-slate-200'}`}
            >
              <CheckCircle2 className={result === 'PASS' ? 'text-emerald-500' : 'text-slate-300'} />
              <span className="text-sm font-semibold">Đạt yêu cầu</span>
            </button>
            <button
              onClick={() => setResult('DEFECT')}
              className={`flex-1 flex flex-col items-center gap-2 p-4 rounded-lg border-2 transition-all ${result === 'DEFECT' ? 'border-rose-500 bg-rose-50 text-rose-700' : 'border-slate-100 text-slate-400 hover:border-slate-200'}`}
            >
              <XCircle className={result === 'DEFECT' ? 'text-rose-500' : 'text-slate-300'} />
              <span className="text-sm font-semibold">Có sai sót</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">SL theo phiếu giao hàng</label>
              <Input type="number" placeholder="Số lượng thực nhận" value={quantityDelivery} onChange={e => setQuantityDelivery(e.target.value)} />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">SL theo đơn đặt hàng</label>
              <Input
                type="number"
                value={totalPoQty > 0 ? String(totalPoQty) : ''}
                readOnly
                className="bg-slate-50 text-slate-500 cursor-not-allowed"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Ngoại quan</label>
            <Input placeholder="Mô tả tình trạng ngoại quan..." value={exterior} onChange={e => setExterior(e.target.value)} />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Chất lượng</label>
            <Input placeholder="Đánh giá chất lượng..." value={quality} onChange={e => setQuality(e.target.value)} />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Tình trạng đóng gói</label>
            <Input placeholder="Mô tả đóng gói..." value={packaging} onChange={e => setPackaging(e.target.value)} />
          </div>

          {result === 'DEFECT' && (
            <div className="space-y-1">
              <label className="text-xs font-semibold text-rose-500 uppercase tracking-wider">Mô tả sai sót <span className="text-rose-400">(bắt buộc, ≥10 ký tự)</span></label>
              <textarea
                className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-rose-400 min-h-[80px]"
                placeholder="Mô tả chi tiết sai sót phát hiện..."
                value={defectDescription}
                onChange={e => setDefectDescription(e.target.value)}
              />
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={loading}>Hủy</Button>
          <Button onClick={handleSubmit} disabled={loading}>
            {loading ? 'Đang xử lý...' : 'Xác nhận'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
