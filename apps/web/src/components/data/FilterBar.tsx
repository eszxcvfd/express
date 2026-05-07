import React, { useState, useEffect } from 'react';
import { Search, Filter, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import * as Select from '@radix-ui/react-select';
import * as Switch from '@radix-ui/react-switch';
import { ChevronDown, Check } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useDebounce } from '../../hooks/useDebounce';

export type FilterType = 'text' | 'select' | 'toggle';

export interface FilterConfig {
  key: string;
  label: string;
  type: FilterType;
  options?: { label: string; value: string }[];
  placeholder?: string;
}

interface FilterBarProps {
  configs: FilterConfig[];
  values: Record<string, any>;
  onChange: (values: Record<string, any>) => void;
  className?: string;
}

export function FilterBar({ configs, values, onChange, className }: FilterBarProps) {
  const { t } = useTranslation();
  const [searchTerm, setSearchTerm] = useState(values.search || '');
  const debouncedSearch = useDebounce(searchTerm, 300);

  useEffect(() => {
    if (debouncedSearch !== values.search) {
      onChange({ ...values, search: debouncedSearch });
    }
  }, [debouncedSearch]);

  const handleValueChange = (key: string, value: any) => {
    onChange({ ...values, [key]: value === 'ALL' ? '' : value });
  };

  const clearFilters = () => {
    setSearchTerm('');
    const resetValues = Object.keys(values).reduce((acc, key) => {
      acc[key] = key === 'isActive' ? true : '';
      return acc;
    }, {} as Record<string, any>);
    onChange(resetValues);
  };

  return (
    <div className={cn('flex flex-wrap items-center gap-4 rounded-xl border border-gray-100 bg-white p-4 shadow-sm', className)}>
      <div className="relative flex-1 min-w-[240px]">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder={t('common.search_placeholder', 'Tìm kiếm...')}
          className="w-full rounded-lg border border-gray-200 py-2 pl-10 pr-4 text-sm transition-all focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/10"
        />
      </div>

      <div className="flex flex-wrap items-center gap-4">
        {configs.map((config) => {
          if (config.type === 'select') {
            return (
              <div key={config.key} className="flex items-center gap-2">
                <span className="text-xs font-medium text-gray-500 uppercase tracking-wider">{config.label}</span>
                <Select.Root
                  value={values[config.key] || 'ALL'}
                  onValueChange={(val) => handleValueChange(config.key, val)}
                >
                  <Select.Trigger className="inline-flex items-center justify-between gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/10 min-w-[140px]">
                    <Select.Value placeholder={config.placeholder || t('common.select_all', 'Tất cả')} />
                    <Select.Icon>
                      <ChevronDown className="h-4 w-4 text-gray-400" />
                    </Select.Icon>
                  </Select.Trigger>
                  <Select.Portal>
                    <Select.Content className="overflow-hidden rounded-lg border border-gray-100 bg-white shadow-xl animate-in fade-in zoom-in-95 duration-200">
                      <Select.Viewport className="p-1">
                        <Select.Item value="ALL" className="relative flex h-9 select-none items-center rounded-md pl-8 pr-4 text-sm text-gray-700 outline-none data-[highlighted]:bg-blue-50 data-[highlighted]:text-blue-700">
                          <Select.ItemText>{t('common.all', 'Tất cả')}</Select.ItemText>
                          <Select.ItemIndicator className="absolute left-2 flex items-center justify-center">
                            <Check className="h-4 w-4" />
                          </Select.ItemIndicator>
                        </Select.Item>
                        {config.options?.map((opt) => (
                          <Select.Item key={opt.value} value={opt.value} className="relative flex h-9 select-none items-center rounded-md pl-8 pr-4 text-sm text-gray-700 outline-none data-[highlighted]:bg-blue-50 data-[highlighted]:text-blue-700">
                            <Select.ItemText>{opt.label}</Select.ItemText>
                            <Select.ItemIndicator className="absolute left-2 flex items-center justify-center">
                              <Check className="h-4 w-4" />
                            </Select.ItemIndicator>
                          </Select.Item>
                        ))}
                      </Select.Viewport>
                    </Select.Content>
                  </Select.Portal>
                </Select.Root>
              </div>
            );
          }

          if (config.type === 'toggle') {
            return (
              <div key={config.key} className="flex items-center gap-3">
                <span className="text-xs font-medium text-gray-500 uppercase tracking-wider">{config.label}</span>
                <Switch.Root
                  checked={values[config.key]}
                  onCheckedChange={(val) => handleValueChange(config.key, val)}
                  className="relative h-6 w-11 rounded-full bg-gray-200 transition-colors data-[state=checked]:bg-blue-600 outline-none focus:ring-4 focus:ring-blue-500/10"
                >
                  <Switch.Thumb className="block h-5 w-5 translate-x-0.5 rounded-full bg-white shadow-sm transition-transform duration-100 will-change-transform data-[state=checked]:translate-x-[20px]" />
                </Switch.Root>
              </div>
            );
          }

          return null;
        })}

        <button
          onClick={clearFilters}
          className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-gray-500 hover:bg-gray-50 hover:text-gray-700 transition-colors"
        >
          <X className="h-4 w-4" />
          {t('common.clear_filters', 'Xóa bộ lọc')}
        </button>
      </div>
    </div>
  );
}
