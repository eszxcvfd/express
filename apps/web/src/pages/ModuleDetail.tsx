import React, { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { 
  ArrowLeft, 
  Edit, 
  Printer, 
  Download, 
  QrCode,
  LayoutGrid,
  History
} from 'lucide-react';
import { format } from 'date-fns';
import { useModuleDetail } from '@/hooks/useModuleDetail';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { StatusBadge } from '@/components/data/StatusBadge';
import { RecordDetailGrid } from '@/components/records/RecordDetailGrid';
import { AuditTrail } from '@/components/records/AuditTrail';
import { ModuleFormModal } from '@/components/forms/ModuleFormModal';
import { useToastStore } from '@/stores/toast.store';

const ModuleDetail: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const addToast = useToastStore((state) => state.addToast);
  const { data: module, isLoading, error } = useModuleDetail(slug || '');
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  if (isLoading) {
    return (
      <div className="space-y-8 animate-pulse">
        <div className="h-20 bg-slate-100 rounded-xl" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="space-y-4">
            <div className="h-32 bg-slate-50 rounded-xl" />
            <div className="h-32 bg-slate-50 rounded-xl" />
          </div>
          <div className="h-64 bg-slate-50 rounded-xl" />
        </div>
      </div>
    );
  }

  if (error || !module) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] text-center">
        <div className="rounded-full bg-red-50 p-4 text-red-500 mb-4">
          <LayoutGrid className="h-12 w-12" />
        </div>
        <h2 className="text-2xl font-bold text-slate-900">{t('module.not_found', 'Không tìm thấy mô-đun')}</h2>
        <p className="text-slate-500 mt-2 max-w-sm">
          {t('module.not_found_desc', 'Mô-đun bạn đang tìm kiếm không tồn tại hoặc đã bị xóa.')}
        </p>
        <Button onClick={() => navigate('/modules')} className="mt-6" variant="outline">
          <ArrowLeft className="h-4 w-4 mr-2" />
          {t('common.back_to_list', 'Quay lại danh sách')}
        </Button>
      </div>
    );
  }

  if (!module.enabled) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] text-center">
        <div className="rounded-full bg-yellow-50 p-4 text-yellow-500 mb-4">
          <LayoutGrid className="h-12 w-12" />
        </div>
        <h2 className="text-2xl font-bold text-slate-900">{t('module.forbidden', 'Không có quyền truy cập')}</h2>
        <p className="text-slate-500 mt-2 max-w-sm">
          {t('module.forbidden_desc', 'Mô-đun này hiện đang tạm dừng hoạt động.')}
        </p>
        <Button onClick={() => navigate('/modules')} className="mt-6" variant="outline">
          <ArrowLeft className="h-4 w-4 mr-2" />
          {t('common.back_to_list', 'Quay lại danh sách')}
        </Button>
      </div>
    );
  }

  const handleActionStub = (action: string) => {
    addToast(t(`action.${action}`, action), 'info');
  };

  const fields = [
    { label: t('module.code', 'Mã mô-đun'), value: module.slug },
    { label: t('module.name', 'Tên hiển thị (VN)'), value: module.displayNameVi },
    { label: t('module.route', 'Đường dẫn (Route)'), value: module.routePath },
    { label: t('module.order', 'Thứ tự hiển thị'), value: module.navOrder },
    { label: t('module.status', 'Trạng thái'), value: <StatusBadge status={module.enabled ? 'ACTIVE' : 'INACTIVE'} /> },
    { label: t('common.created_at', 'Ngày tạo'), value: module.createdAt ? format(new Date(module.createdAt), 'dd/MM/yyyy HH:mm') : 'N/A' },
  ];

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <Helmet>
        <title>{module.displayNameVi} | {t('seo.siteName', 'SPX Express WMS')}</title>
        <meta name="description" content={t('seo.moduleDetail.description', 'Xem thông tin chi tiết và lịch sử thay đổi của mô-đun.')} />
      </Helmet>
      <div className="flex flex-col gap-6">
        <Button 
          variant="ghost" 
          size="sm" 
          onClick={() => navigate('/modules')}
          className="-ml-2 w-fit text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          {t('common.back', 'Quay lại')}
        </Button>

        <PageHeader
          title={module.displayNameVi}
          description={t('module.detail_description', 'Xem thông tin chi tiết và lịch sử thay đổi của mô-đun.')}
          icon={<LayoutGrid className="h-6 w-6" />}
        >
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" data-testid="btn-print" onClick={() => handleActionStub('print')}>
              <Printer className="h-4 w-4 mr-2" />
              {t('action.print', 'In ấn')}
            </Button>
            <Button variant="outline" data-testid="btn-export" onClick={() => handleActionStub('export')}>
              <Download className="h-4 w-4 mr-2" />
              {t('action.export', 'Xuất dữ liệu')}
            </Button>
            <Button variant="outline" data-testid="btn-barcode" onClick={() => handleActionStub('barcode')}>
              <QrCode className="h-4 w-4 mr-2" />
              {t('action.barcode', 'Mã vạch')}
            </Button>
            <Button onClick={() => setIsEditModalOpen(true)}>
              <Edit className="h-4 w-4 mr-2" />
              {t('common.edit', 'Chỉnh sửa')}
            </Button>
          </div>
        </PageHeader>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50">
              <h2 className="text-sm font-bold text-slate-900 uppercase tracking-tight">
                {t('common.basic_info', 'Thông tin cơ bản')}
              </h2>
            </div>
            <div className="p-6">
              <RecordDetailGrid fields={fields} />
            </div>
          </section>

          <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 uppercase tracking-tight flex items-center gap-2">
                <History className="h-4 w-4" />
                {t('audit.trail_title', 'Nhật ký thay đổi')}
              </h2>
            </div>
            <div className="p-6">
              <AuditTrail table="modules" recordId={module.id} />
            </div>
          </section>
        </div>

        <aside className="space-y-6">
          <div className="bg-gradient-to-br from-blue-600 to-indigo-700 rounded-xl p-6 text-white shadow-lg shadow-blue-600/20">
            <h3 className="font-bold text-lg">{t('module.quick_actions', 'Thao tác nhanh')}</h3>
            <p className="text-blue-100 text-sm mt-1">{t('module.quick_actions_desc', 'Cập nhật trạng thái hoặc cấu hình mô-đun.')}</p>
            <div className="mt-6 space-y-3">
              <Button 
                variant="secondary" 
                className="w-full justify-start bg-white/10 hover:bg-white/20 border-white/10 text-white"
                onClick={() => setIsEditModalOpen(true)}
              >
                <Edit className="h-4 w-4 mr-2" />
                {t('module.edit_config', 'Cấu hình mô-đun')}
              </Button>
            </div>
          </div>
        </aside>
      </div>

      <ModuleFormModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        module={module}
      />
    </div>
  );
};

export default ModuleDetail;
