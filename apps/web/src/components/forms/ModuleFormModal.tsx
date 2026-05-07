import React, { useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { CreateModuleSchema, ModuleSchema } from '@wms/shared';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { Switch } from '@/components/ui/Switch';
import { useCreateModule, useUpdateModule } from '@/hooks/useModuleMutations';

type Module = z.infer<typeof ModuleSchema>;
type FormValues = z.infer<typeof CreateModuleSchema>;

interface ModuleFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  module?: Module | null;
}

export const ModuleFormModal: React.FC<ModuleFormModalProps> = ({
  isOpen,
  onClose,
  module,
}) => {
  const { t } = useTranslation();
  const isEdit = !!module;
  
  const createMutation = useCreateModule();
  const updateMutation = useUpdateModule(module?.id || '');

  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(CreateModuleSchema),
    defaultValues: {
      slug: '',
      displayNameVi: '',
      navOrder: 0,
      enabled: true,
      routePath: '',
    },
  });

  useEffect(() => {
    if (module) {
      reset({
        slug: module.slug,
        displayNameVi: module.displayNameVi,
        navOrder: module.navOrder,
        enabled: module.enabled,
        routePath: module.routePath,
      });
    } else {
      reset({
        slug: '',
        displayNameVi: '',
        navOrder: 0,
        enabled: true,
        routePath: '',
      });
    }
  }, [module, reset]);

  const onSubmit = async (data: FormValues) => {
    if (isEdit) {
      await updateMutation.mutateAsync(data);
    } else {
      await createMutation.mutateAsync(data);
    }
    onClose();
  };

  const isLoading = createMutation.isPending || updateMutation.isPending;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? t('module.edit_title', 'Chỉnh sửa mô-đun') : t('module.create_title', 'Thêm mô-đun mới')}
          </DialogTitle>
          <DialogDescription>
            {t('module.form_description', 'Nhập thông tin chi tiết cho mô-đun hệ thống.')}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 py-4">
          <div className="grid gap-2">
            <Label htmlFor="slug">{t('module.code', 'Mã mô-đun')}</Label>
            <Input
              id="slug"
              data-testid="field-slug"
              {...register('slug')}
              placeholder="e.g. inventory-management"
              disabled={isEdit}
            />
            {errors.slug && (
              <p className="text-xs text-red-500" data-testid="error-slug">{errors.slug.message}</p>
            )}
          </div>
          
          <div className="grid gap-2">
            <Label htmlFor="displayNameVi">{t('module.name', 'Tên hiển thị (VN)')}</Label>
            <Input
              id="displayNameVi"
              data-testid="field-displayNameVi"
              {...register('displayNameVi')}
              placeholder="e.g. Quản lý kho"
            />
            {errors.displayNameVi && (
              <p className="text-xs text-red-500" data-testid="error-displayNameVi">{errors.displayNameVi.message}</p>
            )}
          </div>

          <div className="grid gap-2">
            <Label htmlFor="routePath">{t('module.route', 'Đường dẫn (Route)')}</Label>
            <Input
              id="routePath"
              data-testid="field-routePath"
              {...register('routePath')}
              placeholder="e.g. /inventory"
            />
            {errors.routePath && (
              <p className="text-xs text-red-500" data-testid="error-routePath">{errors.routePath.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label htmlFor="navOrder">{t('module.order', 'Thứ tự hiển thị')}</Label>
              <Input
                id="navOrder"
                type="number"
                {...register('navOrder', { valueAsNumber: true })}
              />
              {errors.navOrder && (
                <p className="text-xs text-red-500">{errors.navOrder.message}</p>
              )}
            </div>
            
            <div className="flex flex-col gap-2">
              <Label htmlFor="enabled">{t('module.status', 'Trạng thái')}</Label>
              <div className="flex h-10 items-center space-x-2">
                <Controller
                  name="enabled"
                  control={control}
                  render={({ field }) => (
                    <Switch
                      id="enabled"
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  )}
                />
                <span className="text-sm text-gray-500">
                  {control._formValues.enabled ? t('common.active', 'Kích hoạt') : t('common.inactive', 'Vô hiệu')}
                </span>
              </div>
            </div>
          </div>

          <DialogFooter className="pt-4">
            <Button type="button" variant="outline" onClick={onClose} disabled={isLoading}>
              {t('common.cancel', 'Hủy')}
            </Button>
            <Button type="submit" data-testid="btn-submit" disabled={isLoading}>
              {isLoading ? t('common.saving', 'Đang lưu...') : t('common.save', 'Lưu thay đổi')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
