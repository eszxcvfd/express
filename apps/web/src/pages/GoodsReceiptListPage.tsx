import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ColumnDef } from '@tanstack/react-table'
import { PackageCheck } from 'lucide-react'
import { format } from 'date-fns'
import { vi } from 'date-fns/locale'
import { PageHeader } from '../components/ui/PageHeader'
import { DataTable } from '../components/data/DataTable'
import { StatusBadge } from '../components/data/StatusBadge'
import { listGoodsReceipts } from '../api/goodsReceipts'

type GoodsReceiptRow = {
  id: string
  receiptCode?: string
  purchaseOrderCode?: string
  supplierName?: string
  warehouseName?: string
  status: string
  createdAt: string
}

const LIMIT = 20
const QC_STATUSES = ['UNDER_INSPECTION', 'INSPECTION_PASSED', 'HAS_DEFECTS', 'PROCESSING_WITH_SUPPLIER', 'SIGNED', 'GR_CREATED', 'LABELS_PRINTED', 'CANCELLED']
const OP_STATUSES = ['PENDING_WAREHOUSE_IN', 'WAREHOUSING', 'COMPLETED']

const GoodsReceiptListPage: React.FC = () => {
  const navigate = useNavigate()
  const [tab, setTab] = useState<'qc' | 'ops'>('qc')
  const [loading, setLoading] = useState(false)
  const [rows, setRows] = useState<GoodsReceiptRow[]>([])
  const [offset, setOffset] = useState(0)
  const [total, setTotal] = useState(0)

  const statuses = useMemo(() => (tab === 'qc' ? QC_STATUSES : OP_STATUSES), [tab])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const all: GoodsReceiptRow[] = []
      for (const status of statuses) {
        const res = await listGoodsReceipts({ status, limit: LIMIT, offset })
        all.push(...((res.receipts ?? []) as GoodsReceiptRow[]))
      }
      const unique = Array.from(new Map(all.map((item) => [item.id, item])).values())
      setRows(unique)
      setTotal(unique.length)
    } catch (error: any) {
      alert(error?.response?.data?.error?.message ?? 'Không thể tải danh sách phiếu nhập kho')
    } finally {
      setLoading(false)
    }
  }, [statuses, offset])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    setOffset(0)
  }, [tab])

  const columns: ColumnDef<GoodsReceiptRow>[] = [
    { accessorKey: 'receiptCode', header: 'Mã phiếu' },
    { accessorKey: 'purchaseOrderCode', header: 'Đơn đặt hàng', cell: ({ row }) => row.original.purchaseOrderCode ?? '—' },
    { accessorKey: 'supplierName', header: 'Nhà cung cấp', cell: ({ row }) => row.original.supplierName ?? '—' },
    { accessorKey: 'warehouseName', header: 'Kho', cell: ({ row }) => row.original.warehouseName ?? '—' },
    { accessorKey: 'status', header: 'Trạng thái', cell: ({ row }) => <StatusBadge status={row.original.status} /> },
    {
      accessorKey: 'createdAt',
      header: 'Ngày tạo',
      cell: ({ row }) => format(new Date(row.original.createdAt), 'dd/MM/yyyy HH:mm', { locale: vi }),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Nhập kho"
        description="Quản lý danh sách phiếu nhập kho theo luồng QC và vận hành"
        icon={<PackageCheck className="w-6 h-6" />}
      />

      <div className="flex gap-1 flex-wrap border-b border-slate-200 pb-px">
        <button
          onClick={() => setTab('qc')}
          className={`px-4 py-2 text-sm font-medium rounded-t transition-colors ${
            tab === 'qc' ? 'text-blue-600 border-b-2 border-blue-600 bg-blue-50' : 'text-slate-600 hover:text-slate-800 hover:bg-slate-50'
          }`}
        >
          Danh sách QC
        </button>
        <button
          onClick={() => setTab('ops')}
          className={`px-4 py-2 text-sm font-medium rounded-t transition-colors ${
            tab === 'ops' ? 'text-blue-600 border-b-2 border-blue-600 bg-blue-50' : 'text-slate-600 hover:text-slate-800 hover:bg-slate-50'
          }`}
        >
          Danh sách vận hành
        </button>
      </div>

      <div onClick={(e) => {
        const row = (e.target as HTMLElement).closest('tr[data-row]')
        if (!row) return
        const idx = Number(row.getAttribute('data-row'))
        if (!Number.isNaN(idx) && rows[idx]) navigate(`/goods-receipts/${rows[idx].id}`)
      }}>
        <DataTable
          columns={columns}
          data={rows}
          isLoading={loading}
          emptyState={<div className="py-8 text-center text-slate-400">Không có phiếu nhập kho</div>}
        />
      </div>

      {total > LIMIT && (
        <div className="flex items-center justify-between text-sm text-slate-600">
          <span>Trang {Math.floor(offset / LIMIT) + 1}</span>
          <div className="flex gap-2">
            <button
              disabled={offset === 0}
              onClick={() => setOffset(Math.max(0, offset - LIMIT))}
              className="px-3 py-1 rounded border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Trước
            </button>
            <button
              disabled={rows.length < LIMIT}
              onClick={() => setOffset(offset + LIMIT)}
              className="px-3 py-1 rounded border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Sau
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default GoodsReceiptListPage
