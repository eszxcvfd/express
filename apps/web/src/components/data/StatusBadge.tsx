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
      case 'UNDER_INSPECTION':
        return { label: t('status.UNDER_INSPECTION', 'Đang kiểm tra'), classes: 'bg-cyan-50 text-cyan-700 border-cyan-200', dot: 'bg-cyan-500' };
      case 'INSPECTION_PASSED':
        return { label: t('status.INSPECTION_PASSED', 'Kiểm tra đạt'), classes: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500' };
      case 'HAS_DEFECTS':
        return { label: t('status.HAS_DEFECTS', 'Có sai sót'), classes: 'bg-rose-50 text-rose-700 border-rose-200', dot: 'bg-rose-500' };
      case 'PROCESSING_WITH_SUPPLIER':
        return { label: t('status.PROCESSING_WITH_SUPPLIER', 'Đang xử lý với NCC'), classes: 'bg-orange-50 text-orange-700 border-orange-200', dot: 'bg-orange-500' };
      case 'SIGNED':
        return { label: t('status.SIGNED', 'Đã ký nhận'), classes: 'bg-sky-50 text-sky-700 border-sky-200', dot: 'bg-sky-500' };
      case 'GR_CREATED':
        return { label: t('status.GR_CREATED', 'Đã tạo phiếu nhập kho'), classes: 'bg-violet-50 text-violet-700 border-violet-200', dot: 'bg-violet-500' };
      case 'LABELS_PRINTED':
        return { label: t('status.LABELS_PRINTED', 'Đã in/ dán nhãn'), classes: 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200', dot: 'bg-fuchsia-500' };
      case 'PENDING_WAREHOUSE_IN':
        return { label: t('status.PENDING_WAREHOUSE_IN', 'Chờ nhập kho'), classes: 'bg-amber-50 text-amber-700 border-amber-200', dot: 'bg-amber-500' };
      case 'WAREHOUSING':
        return { label: t('status.WAREHOUSING', 'Đang nhập kho'), classes: 'bg-blue-50 text-blue-700 border-blue-200', dot: 'bg-blue-500' };
      case 'COMPLETED':
        return { label: t('status.COMPLETED', 'Hoàn thành'), classes: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500' };
      case 'WAITING_RECEIVING':
        return { label: t('status.WAITING_RECEIVING', 'Chờ tiếp nhận'), classes: 'bg-slate-50 text-slate-700 border-slate-200', dot: 'bg-slate-500' };
      case 'CANCELLED':
        return { label: t('status.CANCELLED', 'Đã hủy'), classes: 'bg-red-50 text-red-700 border-red-200', dot: 'bg-red-500' };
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
