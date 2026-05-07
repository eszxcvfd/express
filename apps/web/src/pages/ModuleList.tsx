import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { ColumnDef } from '@tanstack/react-table';
import { Download, Plus, LayoutGrid, MoreHorizontal, Edit, Trash2 } from 'lucide-react';
import { DataTable } from '../components/data/DataTable';
import { FilterBar, FilterConfig } from '../components/data/FilterBar';
import { Pagination } from '../components/data/Pagination';
import { StatusBadge } from '../components/data/StatusBadge';
import { useModulesQuery } from '../hooks/useModulesQuery';
import { useStatuses } from '../hooks/useStatuses';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { ModuleFormModal } from '../components/forms/ModuleFormModal';

export default function ModuleList() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params, setParams] = useState({
    page: 1,
    limit: 10,
    search: '',
    statusId: '',
    isActive: true,
  });

  const { data: modulesData, isLoading } = useModulesQuery(params);
  const { data: statuses } = useStatuses();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedModule, setSelectedModule] = useState<any | null>(null);

  const handleAdd = () => {
    setSelectedModule(null);
    setIsModalOpen(true);
  };

  const handleEdit = (module: any) => {
    setSelectedModule(module);
    setIsModalOpen(true);
  };

  const filterConfigs: FilterConfig[] = [
    {
      key: 'statusId',
      label: t('module.status', 'Trạng thái'),
      type: 'select',
      options: statuses?.map((s) => ({ label: s.name, value: s.id })),
      placeholder: t('common.select_status', 'Chọn trạng thái'),
    },
    {
      key: 'isActive',
      label: t('module.active', 'Kích hoạt'),
      type: 'toggle',
    },
  ];

  const columns: ColumnDef<any>[] = [
    {
      accessorKey: 'slug',
      header: t('module.code', 'Mã'),
      cell: (info) => <code className="rounded bg-gray-100 px-1.5 py-0.5 font-mono text-xs text-blue-700">{info.getValue() as string}</code>,
    },
    {
      accessorKey: 'displayNameVi',
      header: t('module.name', 'Tên mô-đun'),
      cell: (info) => <span className="font-medium text-gray-900">{info.getValue() as string}</span>,
    },
    {
      accessorKey: 'routePath',
      header: t('module.route', 'Đường dẫn'),
      cell: (info) => <span className="text-gray-500">{info.getValue() as string}</span>,
    },
    {
      accessorKey: 'navOrder',
      header: t('module.order', 'Thứ tự'),
      cell: (info) => <span className="text-gray-500">{info.getValue() as number}</span>,
    },
    {
      accessorKey: 'enabled',
      header: t('module.status', 'Trạng thái'),
      cell: (info) => <StatusBadge status={String(info.getValue())} />,
    },
    {
      id: 'actions',
      cell: (info) => (
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button className="inline-flex h-8 w-8 items-center justify-center rounded-md text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors">
              <MoreHorizontal className="h-4 w-4" />
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content className="z-50 min-w-[160px] overflow-hidden rounded-lg border border-gray-100 bg-white p-1 shadow-xl animate-in fade-in zoom-in-95 duration-200">
              <DropdownMenu.Item 
                onClick={() => navigate(`/modules/${info.row.original.slug}`)}
                className="flex items-center gap-2 rounded-md px-3 py-2 text-sm text-gray-700 outline-none data-[highlighted]:bg-blue-50 data-[highlighted]:text-blue-700 cursor-pointer"
              >
                <LayoutGrid className="h-4 w-4" />
                {t('common.view_detail', 'Xem chi tiết')}
              </DropdownMenu.Item>
              <DropdownMenu.Item 
                onClick={() => handleEdit(info.row.original)}
                className="flex items-center gap-2 rounded-md px-3 py-2 text-sm text-gray-700 outline-none data-[highlighted]:bg-blue-50 data-[highlighted]:text-blue-700 cursor-pointer"
              >
                <Edit className="h-4 w-4" />
                {t('common.edit', 'Chỉnh sửa')}
              </DropdownMenu.Item>
              <DropdownMenu.Item className="flex items-center gap-2 rounded-md px-3 py-2 text-sm text-red-600 outline-none data-[highlighted]:bg-red-50 cursor-pointer">
                <Trash2 className="h-4 w-4" />
                {t('common.delete', 'Xóa')}
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      ),
    },
  ];

  const handleExport = () => {
    const url = `${import.meta.env.VITE_API_BASE_URL}/api/v1/modules?format=csv&search=${params.search}&statusId=${params.statusId}&isActive=${params.isActive}`;
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `modules_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-blue-600 p-2 text-white shadow-lg shadow-blue-600/20">
            <LayoutGrid className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{t('nav.modules', 'Cấu hình hệ thống')}</h1>
            <p className="text-sm text-gray-500">{t('module.description', 'Quản lý và thiết lập các mô-đun chức năng trong hệ thống.')}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleExport}
            className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-gray-700 shadow-sm transition-all hover:bg-gray-50 active:scale-95"
          >
            <Download className="h-4 w-4" />
            {t('action.export', 'Xuất dữ liệu')}
          </button>
          <button 
            onClick={handleAdd}
            className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-blue-600/20 transition-all hover:bg-blue-700 active:scale-95"
          >
            <Plus className="h-4 w-4" />
            {t('common.add_new', 'Thêm mới')}
          </button>
        </div>
      </div>

      <FilterBar
        configs={filterConfigs}
        values={params}
        onChange={(newParams) => setParams((p) => ({ ...p, ...newParams, page: 1 }))}
      />

      <DataTable
        columns={columns}
        data={modulesData?.data || []}
        isLoading={isLoading}
      />

      {modulesData?.meta && (
        <Pagination
          currentPage={params.page}
          totalPages={modulesData.meta.totalPages}
          onPageChange={(page) => setParams((p) => ({ ...p, page }))}
        />
      )}

      <ModuleFormModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        module={selectedModule}
      />
    </div>
  );
}
