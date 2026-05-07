import React from 'react';
import { useTranslation } from 'react-i18next';
import { format } from 'date-fns';
import { useAuditTrail } from '@/hooks/useAuditTrail';
import { EmptyState } from '../ui/EmptyState';
import { History, User, Activity } from 'lucide-react';
import { cn } from '@/lib/utils';

interface AuditTrailProps {
  table: string;
  recordId: string;
}

export const AuditTrail: React.FC<AuditTrailProps> = ({ table, recordId }) => {
  const { t } = useTranslation();
  const { data: auditEntries, isLoading } = useAuditTrail(table, recordId);

  if (isLoading) {
    return (
      <div className="space-y-4 animate-pulse">
        {[1, 2, 3].map((i) => (
          <div key={i} className="flex gap-4 p-4 rounded-lg bg-slate-50">
            <div className="h-10 w-10 bg-slate-200 rounded-full" />
            <div className="space-y-2 flex-1">
              <div className="h-4 w-32 bg-slate-200 rounded" />
              <div className="h-3 w-48 bg-slate-100 rounded" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (!auditEntries || auditEntries.length === 0) {
    return (
      <EmptyState
        icon={<History className="h-8 w-8" />}
        title={t('audit.empty_title', 'Không có nhật ký')}
        description={t('audit.empty_description', 'Chưa có thay đổi nào được ghi lại cho bản ghi này.')}
      />
    );
  }

  return (
    <div className="relative space-y-0 before:absolute before:left-[1.25rem] before:top-4 before:bottom-4 before:w-0.5 before:bg-slate-100">
      {auditEntries.map((entry, index) => (
        <div key={entry.id} className="relative flex gap-6 pb-8 last:pb-0">
          <div className="z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white border-2 border-slate-100 text-slate-400 shadow-sm">
            <Activity className="h-5 w-5" />
          </div>
          
          <div className="flex flex-col gap-1 pt-1">
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-900">
                {t(`audit.action.${entry.actionType}`, entry.actionType)}
              </span>
              <span className="text-slate-400">by</span>
              <span className="flex items-center gap-1 text-sm font-semibold text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
                <User className="h-3 w-3" />
                {entry.actorName}
              </span>
            </div>
            
            <span className="text-sm text-slate-500">
              {format(new Date(entry.createdAt), 'dd/MM/yyyy HH:mm')}
            </span>

            {entry.diff && Object.keys(entry.diff).length > 0 && (
              <div className="mt-2 rounded-lg border border-slate-100 bg-slate-50/50 p-3 text-xs text-slate-600">
                <ul className="space-y-1">
                  {Object.entries(entry.diff).map(([key, value]) => (
                    <li key={key} className="flex gap-1.5">
                      <span className="font-semibold text-slate-500">{key}:</span>
                      <span className="text-blue-700">
                        {typeof value === 'object' ? JSON.stringify(value) : String(value)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
};
