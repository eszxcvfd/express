import React, { useState } from 'react'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../ui/Dialog'
import { confirmWarehouseIn } from '../../api/goodsReceipts'
import { MapPin } from 'lucide-react'

interface ItemRow {
  id: string
  productId: string
  productName?: string
  actualQuantity?: number
  plannedLocationId?: string
  actualLocationId?: string | null
}

interface Props {
  id: string
  items: ItemRow[]
  open: boolean
  onClose: () => void
  onDone: () => void
}

export const ConfirmWarehouseInDialog: React.FC<Props> = ({ id, items, open, onClose, onDone }) => {
  const [locations, setLocations] = useState<Record<string, string>>(() =>
    Object.fromEntries(items.map(it => [it.id, it.actualLocationId ?? it.plannedLocationId ?? '']))
  )
  const [loading, setLoading] = useState(false)

  const handleSubmit = async () => {
    for (const item of items) {
      if (!locations[item.id]?.trim()) {
        alert(`Vui lòng nhập vị trí thực tế cho: ${item.productName ?? item.productId}`)
        return
      }
    }
    setLoading(true)
    try {
      await confirmWarehouseIn(id, {
        itemUpdates: items.map(it => ({
          itemId: it.id,
          actualLocationId: locations[it.id],
        })),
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
          <DialogTitle>Xác nhận nhập kho</DialogTitle>
          <DialogDescription>
            Xác nhận vị trí thực tế đã đặt hàng. Sau khi xác nhận, tồn kho sẽ được cập nhật tự động.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-2">
          {items.map(item => (
            <div key={item.id} className="flex items-center gap-4 p-3 bg-slate-50 rounded-lg border border-slate-100">
              <div className="flex-1 min-w-0">
                <p className="font-medium text-slate-900 truncate">{item.productName ?? item.productId}</p>
                <p className="text-xs text-slate-500 mt-0.5">SL: {item.actualQuantity} | Vị trí dự kiến: {item.plannedLocationId ?? '—'}</p>
              </div>
              <div className="flex items-center gap-2 w-48 shrink-0">
                <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                <Input
                  placeholder="Vị trí thực tế..."
                  value={locations[item.id] ?? ''}
                  onChange={e => setLocations(prev => ({ ...prev, [item.id]: e.target.value }))}
                  className="text-sm"
                />
              </div>
            </div>
          ))}
          {items.length === 0 && (
            <p className="text-center text-slate-400 py-4">Không có hàng hóa để xác nhận</p>
          )}
        </div>
        <div className="p-3 bg-emerald-50 border border-emerald-100 rounded-lg">
          <p className="text-sm text-emerald-700 font-medium">⚠️ Sau khi xác nhận, tồn kho sẽ được cập nhật và không thể hoàn tác.</p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={loading}>Hủy</Button>
          <Button onClick={handleSubmit} disabled={loading || items.length === 0}>
            {loading ? 'Đang cập nhật tồn kho...' : 'Xác nhận hoàn thành nhập kho'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
