import React from 'react';
import {
  useReactTable,
  getCoreRowModel,
  flexRender,
  ColumnDef,
} from '@tanstack/react-table';
import { cn } from '../../lib/utils';
import { useTranslation } from 'react-i18next';
import { Inbox } from 'lucide-react';

interface DataTableProps<TData> {
  columns: ColumnDef<TData, any>[];
  data: TData[];
  isLoading?: boolean;
  emptyState?: React.ReactNode;
  className?: string;
  onRowClick?: (row: TData) => void;
}

export function DataTable<TData>({
  columns,
  data,
  isLoading,
  emptyState,
  className,
  onRowClick,
}: DataTableProps<TData>) {
  const { t } = useTranslation();
  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  const skeletonRows = Array.from({ length: 5 });

  return (
    <div className={cn('relative overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-sm', className)}>
      <table className="w-full text-left text-sm text-gray-500">
        <thead className="bg-gray-50 text-xs uppercase text-gray-700">
          {table.getHeaderGroups().map((headerGroup) => (
            <tr key={headerGroup.id}>
              {headerGroup.headers.map((header) => (
                <th key={header.id} className="px-6 py-4 font-semibold tracking-wider">
                  {header.isPlaceholder
                    ? null
                    : flexRender(header.column.columnDef.header, header.getContext())}
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody className="divide-y divide-gray-100">
          {isLoading ? (
            skeletonRows.map((_, idx) => (
              <tr key={`skeleton-${idx}`} className="animate-pulse bg-white">
                {columns.map((_, colIdx) => (
                  <td key={`skeleton-cell-${colIdx}`} className="whitespace-nowrap px-6 py-4">
                    <div className="h-4 w-full rounded bg-gray-100"></div>
                  </td>
                ))}
              </tr>
            ))
          ) : table.getRowModel().rows.length > 0 ? (
            table.getRowModel().rows.map((row) => (
              <tr
                key={row.id}
                className={cn(
                  'group bg-white transition-colors hover:bg-blue-50/30',
                  onRowClick && 'cursor-pointer'
                )}
                onClick={() => onRowClick?.(row.original)}
              >
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id} className="whitespace-nowrap px-6 py-4 text-gray-600">
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={columns.length} className="px-6 py-20 text-center">
                {emptyState || (
                  <div className="flex flex-col items-center justify-center space-y-3">
                    <div className="rounded-full bg-gray-50 p-4">
                      <Inbox className="h-8 w-8 text-gray-300" />
                    </div>
                    <div className="text-base font-medium text-gray-900">
                      {t('common.no_data', 'Không có dữ liệu')}
                    </div>
                    <p className="text-sm text-gray-500">
                      {t('common.no_data_description', 'Thử thay đổi bộ lọc hoặc thêm mới dữ liệu.')}
                    </p>
                  </div>
                )}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
