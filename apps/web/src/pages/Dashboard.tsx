import React from 'react';
import { Helmet } from 'react-helmet-async';
import { useTranslation } from 'react-i18next';
import { 
  Package, 
  ArrowLeftRight, 
  AlertTriangle, 
  CheckCircle2,
  LayoutGrid
} from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { MetricCard } from '@/components/dashboard/MetricCard';
import { ModuleGrid } from '@/components/dashboard/ModuleGrid';
import { useAuthStore } from '../stores/auth.store';
import { Navigate } from 'react-router-dom';

const Dashboard: React.FC = () => {
  const { t } = useTranslation();
  const user = useAuthStore((state) => state.user);

  if (user?.role === 'supplier_portal') {
    return <Navigate to="/supplier-portal" replace />;
  }

  const metrics = [
    {
      title: t('dashboard.metrics.total_inventory', 'Tổng tồn kho'),
      value: '12,480',
      icon: <Package className="h-6 w-6" />,
      trend: { delta: 12, direction: 'up' as const },
    },
    {
      title: t('dashboard.metrics.today_transactions', 'Giao dịch hôm nay'),
      value: '154',
      icon: <ArrowLeftRight className="h-6 w-6" />,
      trend: { delta: 8, direction: 'up' as const },
    },
    {
      title: t('dashboard.metrics.pending_orders', 'Đơn hàng chờ xử lý'),
      value: '23',
      icon: <AlertTriangle className="h-6 w-6" />,
      trend: { delta: 4, direction: 'down' as const },
    },
    {
      title: t('dashboard.metrics.completed_today', 'Đã hoàn thành'),
      value: '131',
      icon: <CheckCircle2 className="h-6 w-6" />,
    },
  ];

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <Helmet>
        <title>{t('seo.dashboard.title', 'Bảng điều khiển | SPX Express WMS')}</title>
        <meta name="description" content={t('seo.dashboard.description', 'Tổng quan hoạt động kho hàng, tồn kho và các mô-đun chức năng.')} />
      </Helmet>
      <PageHeader
        title={t('nav.dashboard', 'Bảng điều khiển')}
        description={t('dashboard.description', 'Tổng quan hoạt động và các mô-đun chức năng.')}
        icon={<LayoutGrid className="h-6 w-6" />}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {metrics.map((metric, index) => (
          <MetricCard
            key={index}
            title={metric.title}
            value={metric.value}
            icon={metric.icon}
            trend={metric.trend}
          />
        ))}
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-slate-900">{t('dashboard.modules_title', 'Hệ thống mô-đun')}</h2>
        </div>
        <ModuleGrid />
      </div>
    </div>
  );
};

export default Dashboard;
