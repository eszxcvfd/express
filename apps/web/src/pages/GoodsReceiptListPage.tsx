import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ColumnDef } from '@tanstack/react-table'
import { ArrowRight, PackageCheck } from 'lucide-react'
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
  receiverName?: string
}

const LIMIT = 50
const QC_STATUSES = ['UNDER_INSPECTION', 'INSPECTION_PASSED', 'HAS_DEFECTS', 'PROCESSING_WITH_SUPPLIER', 'SIGNED', 'GR_CREATED', 'LABELS_PRINTED', 'CANCELLED']
const OP_STATUSES = ['PENDING_WAREHOUSE_IN', 'WAREHOUSING', 'COMPLETED']

const STATUS_ACTION_LABEL: Record<string, string> = {
  UNDER_INSPECTION: 'Kiểm tra hàng',
  INSPECTION_PASSED: 'Ký nhận',
  HAS_DEFECTS: 'Xử lý sai sót',
  PROCESSING_WITH_SUPPLIER: 'Hoàn tất xử lý',
  SIGNED: 'Tạo phiếu NK',
  GR_CREATED: 'In & dán nhãn',
  LABELS_PRINTED: 'Hoàn thành QC',
  PENDING_WAREHOUSE_IN: 'Bắt đầu nhập',
  WAREHOUSING: 'Xác nhận nhập kho',
  COMPLETED: 'Đã hoàn thành',
  CANCELLED: 'Đã hủy',
}

const GoodsReceiptListPage: React.FC = () => {
  const navigate = useNavigate()
  const [tab, setTab] = useState<'qc' | 'ops'>('qc')
  const [loading, setLoading] = useState(false)
  const [rows, setRows] = useState<GoodsReceiptRow[]>([])

  const statuses = useMemo(() => (tab === 'qc' ? QC_STATUSES : OP_STATUSES), [tab])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const all: GoodsReceiptRow[] = []
      for (const status of statuses) {
        const res = await listGoodsReceipts({ status, limit: LIMIT, offset: 0 })
        all.push(...((res.receipts ?? []) as GoodsReceiptRow[]))
      }
      const unique = Array.from(new Map(all.map((item) => [item.id, item])).values())
      // Sort newest first
      unique.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      setRows(unique)
    } catch (error: any) {
      alert(error?.response?.data?.error?.message ?? 'Không thể tải danh sách phiếu nhập kho')
    } finally {
      setLoading(false)
    }
  }, [statuses])

  useEffect(() => { load() }, [load])
  useEffect(() => { setRows([]) }, [tab])

  const goDetail = (row: GoodsReceiptRow) => navigate(`/goods-receipts/${row.id}`)

  const columns: ColumnDef<GoodsReceiptRow>[] = [
    {
      accessorKey: 'receiptCode',
      header: 'Mã phiếu',
      cell: ({ row }) => (
        <span className="font-mono font-semibold text-blue-700">{row.original.receiptCode ?? '—'}</span>
      ),
    },
    {
      accessorKey: 'warehouseName',
      header: 'Kho',
      cell: ({ row }) => row.original.warehouseName ?? row.original.id?.slice(0, 8) ?? '—',
    },
    {
      accessorKey: 'receiverName',
      header: 'Người tiếp nhận',
      cell: ({ row }) => row.original.receiverName ?? '—',
    },
    {
      accessorKey: 'status',
      header: 'Trạng thái',
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
    },
    {
      accessorKey: 'createdAt',
      header: 'Ngày tạo',
      cell: ({ row }) => format(new Date(row.original.createdAt), 'dd/MM/yyyy HH:mm', { locale: vi }),
    },
    {
      id: 'action',
      header: 'Thao tác tiếp theo',
      cell: ({ row }) => {
        const label = STATUS_ACTION_LABEL[row.original.status]
        const isDone = ['COMPLETED', 'CANCELLED'].includes(row.original.status)
        return (
          <button
            onClick={(e) => { e.stopPropagation(); goDetail(row.original) }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              isDone
                ? 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                : 'bg-blue-600 text-white hover:bg-blue-700'
            }`}
          >
            {label ?? 'Xem chi tiết'}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )
      },
    },
  ]

  const qcCount = rows.filter(r => QC_STATUSES.includes(r.status) && !['COMPLETED','CANCELLED'].includes(r.status)).length
  const opsCount = rows.filter(r => OP_STATUSES.includes(r.status) && r.status !== 'COMPLETED').length

  return (
    <div className="space-y-6">
      <PageHeader
        title="Nhập kho"
        description="Quản lý phiếu nhập kho — click vào hàng hoặc nút thao tác để xử lý"
        icon={<PackageCheck className="w-6 h-6" />}
      />

      <div className="flex gap-1 border-b border-slate-200 pb-px">
        <button
          onClick={() => setTab('qc')}
          className={`px-4 py-2 text-sm font-medium rounded-t transition-colors flex items-center gap-2 ${
            tab === 'qc' ? 'text-blue-600 border-b-2 border-blue-600 bg-blue-50' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          Danh sách QC
          {qcCount > 0 && tab !== 'qc' && (
            <span className="bg-blue-500 text-white text-[10px] rounded-full px-1.5 py-0.5">{qcCount}</span>
          )}
        </button>
        <button
          onClick={() => setTab('ops')}
          className={`px-4 py-2 text-sm font-medium rounded-t transition-colors flex items-center gap-2 ${
            tab === 'ops' ? 'text-blue-600 border-b-2 border-blue-600 bg-blue-50' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          Danh sách vận hành
          {opsCount > 0 && tab !== 'ops' && (
            <span className="bg-orange-500 text-white text-[10px] rounded-full px-1.5 py-0.5">{opsCount}</span>
          )}
        </button>
      </div>

      {!loading && rows.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl py-16 text-center">
          <PackageCheck className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-500 font-medium">Không có phiếu nhập kho</p>
          <p className="text-slate-400 text-sm mt-1">
            {tab === 'qc' ? 'Chưa có phiếu nào cần QC xử lý' : 'Chưa có phiếu nào cần vận hành xử lý'}
          </p>
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={rows}
          isLoading={loading}
          onRowClick={goDetail}
          emptyState={<div className="py-8 text-center text-slate-400">Không có phiếu nhập kho</div>}
        />
      )}
    </div>
  )
}

export default GoodsReceiptListPage
