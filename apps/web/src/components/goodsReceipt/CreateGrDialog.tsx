import React, { useState } from 'react'
import { Button } from '../ui/Button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../ui/Dialog'
import { createGr } from '../../api/goodsReceipts'
import { AlertTriangle } from 'lucide-react'

interface ItemRow {
  id: string
  productId: string
  productName?: string
  expectedQuantity?: number
  plannedLocationId?: string
}

interface PoItemRow {
  id: string
  productId: string
  productName?: string | null
  quantity: number
}

interface LocationRow {
  id: string
  code: string
}

interface Props {
  id: string
  items: ItemRow[]
  poItems?: PoItemRow[]
  availableLocations?: LocationRow[]
  open: boolean
  onClose: () => void
  onDone: () => void
}

interface GrItemForm {
  productId: string
  productName: string
  expectedQuantity: number
  actualQuantity: string
  plannedLocationId: string
}

export const CreateGrDialog: React.FC<Props> = ({ id, items, poItems = [], availableLocations = [], open, onClose, onDone }) => {
  // Dùng goodsReceiptItems nếu có, fallback về poItems từ đơn hàng
  const sourceItems = items.length > 0 ? items : poItems.map(p => ({
    id: p.id,
    productId: p.productId,
    productName: p.productName ?? p.productId,
    expectedQuantity: p.quantity,
    plannedLocationId: '',
  }))

  // Auto-assign: mỗi sản phẩm lấy location theo thứ tự (round-robin)
  const defaultLocation = (idx: number) => {
    if (availableLocations.length === 0) return ''
    return availableLocations[idx % availableLocations.length].id
  }

  const [rows, setRows] = useState<GrItemForm[]>(() =>
    sourceItems.map((it, idx) => ({
      productId: it.productId,
      productName: it.productName ?? it.productId,
      expectedQuantity: it.expectedQuantity ?? 0,
      actualQuantity: String(it.expectedQuantity ?? 0),
      plannedLocationId: it.plannedLocationId || defaultLocation(idx),
    }))
  )
  const [loading, setLoading] = useState(false)
  const [warnings, setWarnings] = useState<string[]>([])
  const [forceMode, setForceMode] = useState(false)

  const updateRow = (idx: number, field: keyof GrItemForm, value: string) => {
    setRows(prev => prev.map((r, i) => i === idx ? { ...r, [field]: value } : r))
  }

  const handleSubmit = async (force = false) => {
    for (const row of rows) {
      if (!row.plannedLocationId.trim()) {
        alert(`Vui lòng chọn vị trí lưu kho cho sản phẩm: ${row.productName}`)
        return
      }
      if (!row.actualQuantity || Number(row.actualQuantity) <= 0) {
        alert(`Số lượng thực tế phải lớn hơn 0 cho: ${row.productName}`)
        return
      }
    }
    setLoading(true)
    try {
      const result = await createGr(id, {
        items: rows.map(r => ({
          productId: r.productId,
          actualQuantity: Number(r.actualQuantity),
          plannedLocationId: r.plannedLocationId,
        })),
        packages: rows.map(r => ({
          productId: r.productId,
          quantity: Number(r.actualQuantity),
          locationId: r.plannedLocationId,
        })),
      }, force)

      if ((result as any)?.warnings?.includes('QUANTITY_EXCEEDS_PO')) {
        setWarnings(['Số lượng nhập vượt quá số lượng trong đơn đặt hàng. Bạn có muốn tiếp tục không?'])
        setForceMode(true)
        setLoading(false)
        return
      }

      onDone()
      onClose()
    } catch (e: any) {
      alert(e?.response?.data?.error?.message ?? 'Thao tác thất bại')
    } finally {
      setLoading(false)
    }
  }

  const locationLabel = (id: string) => {
    const loc = availableLocations.find(l => l.id === id)
    return loc ? loc.code : id
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Tạo phiếu nhập kho</DialogTitle>
          <DialogDescription>Xác nhận số lượng thực tế và vị trí lưu kho cho từng sản phẩm.</DialogDescription>
        </DialogHeader>

        {warnings.length > 0 && (
          <div className="flex items-start gap-3 p-3 bg-amber-50 border border-amber-200 rounded-lg">
            <AlertTriangle className="w-5 h-5 text-amber-500 mt-0.5 shrink-0" />
            <div className="space-y-2">
              {warnings.map((w, i) => <p key={i} className="text-sm text-amber-800">{w}</p>)}
            </div>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-slate-600">Sản phẩm</th>
                <th className="text-right px-4 py-3 font-semibold text-slate-600">SL đặt hàng</th>
                <th className="text-right px-4 py-3 font-semibold text-slate-600">SL thực tế</th>
                <th className="text-left px-4 py-3 font-semibold text-slate-600">Vị trí lưu kho</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((row, idx) => {
                const qty = Number(row.actualQuantity)
                const overrun = qty > row.expectedQuantity
                return (
                  <tr key={row.productId}>
                    <td className="px-4 py-3 font-medium text-slate-900">{row.productName}</td>
                    <td className="px-4 py-3 text-right text-slate-500">{row.expectedQuantity}</td>
                    <td className="px-4 py-3 text-right w-28">
                      <input
                        type="number"
                        min={1}
                        className={`w-full border rounded-md px-2 py-1.5 text-right text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 ${overrun ? 'border-amber-400' : 'border-slate-200'}`}
                        value={row.actualQuantity}
                        onChange={e => updateRow(idx, 'actualQuantity', e.target.value)}
                      />
                      {overrun && <p className="text-xs text-amber-600 mt-1">Vượt SL đặt hàng</p>}
                    </td>
                    <td className="px-4 py-3 w-44">
                      {availableLocations.length > 0 ? (
                        <select
                          className="w-full border border-slate-200 rounded-md px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 bg-white"
                          value={row.plannedLocationId}
                          onChange={e => updateRow(idx, 'plannedLocationId', e.target.value)}
                        >
                          <option value="">-- Chọn vị trí --</option>
                          {availableLocations.map(loc => (
                            <option key={loc.id} value={loc.id}>{loc.code}</option>
                          ))}
                        </select>
                      ) : (
                        <input
                          className="w-full border border-slate-200 rounded-md px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                          placeholder="VD: loc-wh-001-a1-1"
                          value={row.plannedLocationId}
                          onChange={e => updateRow(idx, 'plannedLocationId', e.target.value)}
                        />
                      )}
                      {row.plannedLocationId && availableLocations.length > 0 && (
                        <p className="text-xs text-emerald-600 mt-0.5">✓ {locationLabel(row.plannedLocationId)}</p>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {availableLocations.length === 0 && (
          <p className="text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded px-3 py-2">
            Chưa có vị trí kho nào trong warehouse. Vui lòng nhập mã vị trí thủ công.
          </p>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={loading}>Hủy</Button>
          {forceMode ? (
            <Button onClick={() => handleSubmit(true)} disabled={loading} className="bg-amber-500 hover:bg-amber-600">
              {loading ? 'Đang xử lý...' : 'Xác nhận vượt số lượng'}
            </Button>
          ) : (
            <Button onClick={() => handleSubmit(false)} disabled={loading}>
              {loading ? 'Đang xử lý...' : 'Tạo phiếu nhập kho'}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
