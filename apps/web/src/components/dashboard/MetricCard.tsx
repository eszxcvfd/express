import React from 'react';
import { cn } from '@/lib/utils';
import { useTranslation } from 'react-i18next';
import { TrendingUp, TrendingDown } from 'lucide-react';

interface MetricCardProps {
  title: string;
  value: string | number;
  icon: React.ReactNode;
  trend?: {
    delta: number;
    direction: 'up' | 'down';
  };
  className?: string;
}

export const MetricCard: React.FC<MetricCardProps> = ({
  title,
  value,
  icon,
  trend,
  className,
}) => {
  const { t } = useTranslation();
  return (
    <div className={cn('bg-white p-6 rounded-xl border border-slate-200 shadow-sm transition-all hover:shadow-md', className)}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <h3 className="mt-2 text-3xl font-bold text-slate-900">{value}</h3>
          
          {trend && (
            <div className="mt-2 flex items-center gap-1">
              <span className={cn(
                'flex items-center text-xs font-medium',
                trend.direction === 'up' ? 'text-emerald-600' : 'text-rose-600'
              )}>
                {trend.direction === 'up' ? <TrendingUp className="h-3 w-3 mr-0.5" /> : <TrendingDown className="h-3 w-3 mr-0.5" />}
                {trend.delta}%
              </span>
              <span className="text-xs text-slate-400">{t('dashboard.vs_last_month', 'so với tháng trước')}</span>
            </div>
          )}
        </div>
        <div className="rounded-lg bg-slate-50 p-3 text-slate-500">
          {icon}
        </div>
      </div>
    </div>
  );
};
