import React from 'react';
import { cn } from '@/lib/utils';

interface Field {
  label: string;
  value: React.ReactNode;
}

interface RecordDetailGridProps {
  fields: Field[];
  className?: string;
}

export const RecordDetailGrid: React.FC<RecordDetailGridProps> = ({
  fields,
  className,
}) => {
  return (
    <div className={cn('grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-6', className)}>
      {fields.map((field, index) => (
        <div key={index} className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-slate-500 uppercase tracking-wider">
            {field.label}
          </span>
          <div className="text-base font-semibold text-slate-900 border-b border-slate-100 pb-2">
            {(field.value !== null && field.value !== undefined && field.value !== '') ? field.value : <span className="text-slate-300 italic">N/A</span>}
          </div>
        </div>
      ))}
    </div>
  );
};
