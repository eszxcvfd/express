import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LayoutGrid, ArrowRight, Lock } from 'lucide-react';
import { useModulesQuery } from '@/hooks/useModulesQuery';
import { cn } from '@/lib/utils';

export const ModuleGrid: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: modulesData, isLoading } = useModulesQuery({ page: 1, limit: 50 });

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="h-48 rounded-xl border border-slate-200 bg-white animate-pulse p-6">
            <div className="h-10 w-10 bg-slate-100 rounded-lg mb-4" />
            <div className="h-5 w-32 bg-slate-100 rounded mb-2" />
            <div className="h-4 w-full bg-slate-50 rounded" />
          </div>
        ))}
      </div>
    );
  }

  const modules = modulesData?.data || [];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {modules.map((module) => (
        <button
          key={module.id}
          onClick={() => module.enabled && navigate(module.routePath)}
          className={cn(
            'group relative flex flex-col p-6 rounded-xl border bg-white text-left transition-all',
            module.enabled 
              ? 'border-slate-200 hover:border-blue-400 hover:shadow-lg hover:-translate-y-1' 
              : 'border-slate-100 bg-slate-50/50 cursor-not-allowed opacity-75'
          )}
        >
          <div className={cn(
            'mb-4 rounded-xl p-3 w-fit transition-colors',
            module.enabled ? 'bg-blue-50 text-blue-600 group-hover:bg-blue-600 group-hover:text-white' : 'bg-slate-200 text-slate-400'
          )}>
            <LayoutGrid className="h-6 w-6" />
          </div>
          
          <div className="flex-1">
            <h3 className={cn(
              'font-bold text-lg',
              module.enabled ? 'text-slate-900' : 'text-slate-500'
            )}>
              {module.displayNameVi}
            </h3>
            <p className="mt-1 text-sm text-slate-500 line-clamp-2">
              {t(`module.desc.${module.slug}`, t('module.default_desc', 'Quản lý các hoạt động và dữ liệu của mô-đun.'))}
            </p>
          </div>

          <div className="mt-6 flex items-center justify-between">
            {module.enabled ? (
              <span className="flex items-center gap-1.5 text-sm font-semibold text-blue-600">
                {t('common.access', 'Truy cập')}
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </span>
            ) : (
              <span className="flex items-center gap-1.5 text-sm font-medium text-slate-400 italic">
                <Lock className="h-3.5 w-3.5" />
                {t('module.coming_soon', 'Sắp ra mắt')}
              </span>
            )}
          </div>
          
          {!module.enabled && (
            <div className="absolute top-4 right-4">
              <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                {t('common.locked', 'Khóa')}
              </span>
            </div>
          )}
        </button>
      ))}
    </div>
  );
};
