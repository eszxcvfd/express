import React, { useState, useEffect, useCallback } from 'react'
import { listAuditLogsApi, AuditLogResponse } from '../api/audit'
import { DataTable } from '../components/data/DataTable'
import { PageHeader } from '../components/ui/PageHeader'
import { Button } from '../components/ui/Button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/ui/Dialog'
import { Input } from '../components/ui/Input'
import { format } from 'date-fns'
import { vi } from 'date-fns/locale'
import { History, Search, Filter, Calendar, XCircle } from 'lucide-react'

const ACTION_TYPE_LABELS: Record<string, string> = {
  created: 'Tạo mới',
  updated: 'Cập nhật',
  deleted: 'Xóa',
  restored: 'Khôi phục',
}

const ACTION_TYPE_COLORS: Record<string, string> = {
  created: 'bg-green-50 text-green-700 border-green-100',
  updated: 'bg-blue-50 text-blue-700 border-blue-100',
  deleted: 'bg-red-50 text-red-700 border-red-100',
  restored: 'bg-purple-50 text-purple-700 border-purple-100',
}

const AuditLogPage: React.FC = () => {
  const [logs, setLogs] = useState<AuditLogResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [limit] = useState(20)
  const [selectedLog, setSelectedLog] = useState<AuditLogResponse | null>(null)
  const [isDetailsOpen, setIsDetailsOpen] = useState(false)

  // Filter states
  const [actorSearch, setActorSearch] = useState('')
  const [debouncedActorSearch, setDebouncedActorSearch] = useState('')
  const [actionTypeFilter, setActionTypeFilter] = useState('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedActorSearch(actorSearch), 300)
    return () => clearTimeout(timer)
  }, [actorSearch])

  const fetchLogs = useCallback(async () => {
    setLoading(true)
    try {
      const response = await listAuditLogsApi(page, limit, {
        actorId: debouncedActorSearch || undefined,
        actionType: actionTypeFilter !== 'all' ? actionTypeFilter : undefined,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
      })
      if (response.ok) {
        setLogs(response.data)
        setTotal(response.meta.total)
      }
    } catch (error) {
      console.error('Failed to fetch audit logs', error)
    } finally {
      setLoading(false)
    }
  }, [page, limit, debouncedActorSearch, actionTypeFilter, dateFrom, dateTo])

  useEffect(() => {
    fetchLogs()
  }, [fetchLogs])

  const resetFilters = () => {
    setActorSearch('')
    setActionTypeFilter('all')
    setDateFrom('')
    setDateTo('')
    setPage(1)
  }

  const handleShowDetails = (log: AuditLogResponse) => {
    setSelectedLog(log)
    setIsDetailsOpen(true)
  }

  const columns = [
    {
      header: 'Thời gian',
      accessorKey: 'createdAt',
      cell: ({ row }: any) => (
        <span className="text-xs font-mono">
          {format(new Date(row.original.createdAt), 'dd/MM/yyyy HH:mm:ss', { locale: vi })}
        </span>
      )
    },
    {
      header: 'Người thực hiện',
      accessorKey: 'actorName',
      cell: ({ row }: any) => (
        <div>
          <div className="font-medium text-slate-900">{row.original.actorName}</div>
          <div className="text-[10px] text-slate-400 font-mono">{row.original.actorId.split('-')[0]}...</div>
        </div>
      )
    },
    {
      header: 'Hành động',
      accessorKey: 'actionType',
      cell: ({ row }: any) => {
        const type = row.original.actionType
        return (
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${ACTION_TYPE_COLORS[type] || 'bg-slate-50'}`}>
            {ACTION_TYPE_LABELS[type] || type}
          </span>
        )
      }
    },
    {
      header: 'Bảng',
      accessorKey: 'recordTable',
      cell: ({ row }: any) => <code className="text-xs text-indigo-600 font-semibold">{row.original.recordTable}</code>
    },
    {
      header: 'ID Bản ghi',
      accessorKey: 'recordId',
      cell: ({ row }: any) => <span className="text-[10px] font-mono text-slate-500">{row.original.recordId}</span>
    },
    {
      header: 'Thao tác',
      id: 'actions',
      cell: ({ row }: any) => (
        <Button variant="ghost" size="sm" onClick={() => handleShowDetails(row.original)}>
          Chi tiết
        </Button>
      )
    }
  ]

  const totalPages = Math.ceil(total / limit)

  return (
    <div className="p-6 space-y-6">
      <PageHeader 
        title="Nhật ký hệ thống" 
        description="Theo dõi mọi thay đổi dữ liệu và hoạt động của người dùng"
        icon={<History size={24} />}
      />

      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-wrap gap-4 items-end">
          <div className="space-y-1.5 flex-1 min-w-[240px]">
            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-2">
              <Search size={14} /> Tìm kiếm người thực hiện
            </label>
            <Input 
              placeholder="Nhập tên hoặc ID người dùng..."
              value={actorSearch}
              onChange={(e) => { setActorSearch(e.target.value); setPage(1); }}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-2">
              <Filter size={14} /> Hành động
            </label>
            <select 
              className="h-10 px-3 py-2 border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500 bg-white min-w-[160px]"
              value={actionTypeFilter}
              onChange={(e) => { setActionTypeFilter(e.target.value); setPage(1); }}
            >
              <option value="all">Tất cả hành động</option>
              {Object.entries(ACTION_TYPE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-2">
              <Calendar size={14} /> Từ ngày
            </label>
            <input 
              type="date"
              className="h-10 px-3 py-2 border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              value={dateFrom}
              onChange={(e) => { setDateFrom(e.target.value); setPage(1); }}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-2">
              <Calendar size={14} /> Đến ngày
            </label>
            <input 
              type="date"
              className="h-10 px-3 py-2 border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              value={dateTo}
              onChange={(e) => { setDateTo(e.target.value); setPage(1); }}
            />
          </div>

          <Button 
            variant="ghost" 
            size="sm" 
            className="text-slate-500 hover:text-red-600 mb-1"
            onClick={resetFilters}
          >
            <XCircle size={16} className="mr-2" /> Xóa bộ lọc
          </Button>
        </div>
      </div>

      <div className="space-y-4">
        <DataTable 
          columns={columns} 
          data={logs} 
          isLoading={loading}
        />

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-2">
            <p className="text-sm text-slate-500">
              Hiển thị {logs.length} trên tổng số {total} bản ghi
            </p>
            <div className="flex gap-2">
              <Button 
                variant="secondary" 
                size="sm" 
                disabled={page === 1} 
                onClick={() => setPage(p => p - 1)}
              >
                Trước
              </Button>
              <div className="flex items-center px-4 text-sm font-medium">
                Trang {page} / {totalPages}
              </div>
              <Button 
                variant="secondary" 
                size="sm" 
                disabled={page === totalPages} 
                onClick={() => setPage(p => p + 1)}
              >
                Sau
              </Button>
            </div>
          </div>
        )}
      </div>

      <Dialog open={isDetailsOpen} onOpenChange={(open) => !open && setIsDetailsOpen(false)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>Chi tiết thay đổi</DialogTitle></DialogHeader>
          {selectedLog && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="p-3 bg-slate-50 rounded-lg">
                  <div className="text-slate-500 text-[10px] uppercase font-bold tracking-wider mb-1">Người thực hiện</div>
                  <div className="font-semibold">{selectedLog.actorName}</div>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg">
                  <div className="text-slate-500 text-[10px] uppercase font-bold tracking-wider mb-1">Thời gian</div>
                  <div className="font-semibold">{format(new Date(selectedLog.createdAt), 'dd/MM/yyyy HH:mm:ss')}</div>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg">
                  <div className="text-slate-500 text-[10px] uppercase font-bold tracking-wider mb-1">Hành động</div>
                  <div className="font-semibold">{ACTION_TYPE_LABELS[selectedLog.actionType] || selectedLog.actionType}</div>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg">
                  <div className="text-slate-500 text-[10px] uppercase font-bold tracking-wider mb-1">Bảng dữ liệu</div>
                  <div className="font-semibold font-mono text-indigo-600">{selectedLog.recordTable}</div>
                </div>
              </div>

              <div>
                <div className="text-slate-500 text-[10px] uppercase font-bold tracking-wider mb-2">Dữ liệu thay đổi (Diff)</div>
                <div className="bg-slate-900 rounded-xl p-4 overflow-auto max-h-[400px]">
                  <pre className="text-xs text-blue-300 font-mono">
                    {JSON.stringify(selectedLog.diff, null, 2)}
                  </pre>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <Button variant="default" onClick={() => setIsDetailsOpen(false)}>Đóng</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default AuditLogPage
