import React, { useEffect, useState } from 'react'
import { getLabels } from '../../api/goodsReceipts'

type LabelItem = {
  packageCode?: string
  package_code?: string
  productName?: string
  product_name?: string
  quantity?: number
  unit?: string
  locationCode?: string
  location_code?: string
  receiptCode?: string
  receipt_code?: string
}

interface GoodsReceiptLabelPrintProps {
  id: string
}

export const GoodsReceiptLabelPrint: React.FC<GoodsReceiptLabelPrintProps> = ({ id }) => {
  const [labels, setLabels] = useState<LabelItem[]>([])

  useEffect(() => {
    const run = async () => {
      try {
        const data = await getLabels(id)
        setLabels((data?.labels ?? data?.packages ?? []) as LabelItem[])
      } catch {
        setLabels([])
      }
    }
    run()
  }, [id])

  if (labels.length === 0) return null

  return (
    <>
      <style>{`
        @media print {
          nav, aside, header, .no-print { display: none !important; }
          .print-labels { display: grid !important; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
          .label-card { border: 1px solid #111827; break-inside: avoid; }
        }
      `}</style>
      <div className="print-labels hidden">
        {labels.map((item, index) => (
          <div key={`${item.packageCode ?? item.package_code ?? index}`} className="label-card p-4 rounded bg-white text-black">
            <h1 className="text-2xl font-bold">{item.packageCode ?? item.package_code ?? 'PKG'}</h1>
            <h2 className="text-base font-semibold mt-2">{item.productName ?? item.product_name ?? 'Sản phẩm'}</h2>
            <p className="mt-2 text-sm">SL: {item.quantity ?? 0} {item.unit ?? ''}</p>
            <p className="text-sm">Vị trí: {item.locationCode ?? item.location_code ?? '—'}</p>
            <p className="text-xs mt-2 text-slate-700">Phiếu: {item.receiptCode ?? item.receipt_code ?? '—'}</p>
          </div>
        ))}
      </div>
    </>
  )
}

export default GoodsReceiptLabelPrint
