import React from 'react';
import { cn } from '../../lib/utils';
import { useTranslation } from 'react-i18next';

interface StatusBadgeProps {
  status: string;
  className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const { t } = useTranslation();

  const getStatusConfig = (s: string) => {
    switch (s.toUpperCase()) {
      case 'ACTIVE': /* falls through */
      case 'ENABLED': /* falls through */
      case 'TRUE': /* falls through */
        return {
          label: t('status.ACTIVE', 'Đang hoạt động'),
          classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
          dot: 'bg-emerald-500',
        };
      case 'INACTIVE': /* falls through */
      case 'DISABLED': /* falls through */
      case 'FALSE': /* falls through */
        return {
          label: t('status.INACTIVE', 'Ngừng hoạt động'),
          classes: 'bg-gray-50 text-gray-600 border-gray-200',
          dot: 'bg-gray-400',
        };
      case 'PENDING': /* falls through */
        return {
          label: t('status.PENDING', 'Chờ xử lý'),
          classes: 'bg-amber-50 text-amber-700 border-amber-200',
          dot: 'bg-amber-500',
        };
      default:
        return {
          label: t(`status.${s.toUpperCase()}`, s),
          classes: 'bg-gray-50 text-gray-600 border-gray-200',
          dot: 'bg-gray-400',
        };
    }
  };

  const config = getStatusConfig(status);

  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium shadow-sm', config.classes, className)}>
      <span className={cn('h-1.5 w-1.5 rounded-full', config.dot)} />
      {config.label}
    </span>
  );
}
