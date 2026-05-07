import { useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '../api/client';
import { useToastStore } from '../stores/toast.store';
import { CreateModuleSchema, UpdateModuleSchema } from '@wms/shared';
import { z } from 'zod';

type CreateModuleInput = z.infer<typeof CreateModuleSchema>;
type UpdateModuleInput = z.infer<typeof UpdateModuleSchema>;

export const useCreateModule = () => {
  const queryClient = useQueryClient();
  const { addToast } = useToastStore();

  return useMutation({
    mutationFn: async (data: CreateModuleInput) => {
      const response = await apiClient.post('/api/v1/modules', data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['modules'] });
      addToast('Tạo module thành công', 'success');
    },
    onError: (error: any) => {
      const message = error.response?.data?.error?.message || error.response?.data?.message || 'Có lỗi xảy ra khi tạo module';
      addToast(message, 'error');
    },
  });
};

export const useUpdateModule = (id: string) => {
  const queryClient = useQueryClient();
  const { addToast } = useToastStore();

  return useMutation({
    mutationFn: async (data: UpdateModuleInput) => {
      const response = await apiClient.patch(`/api/v1/modules/${id}`, data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['modules'] });
      addToast('Cập nhật module thành công', 'success');
    },
    onError: (error: any) => {
      const message = error.response?.data?.error?.message || error.response?.data?.message || 'Có lỗi xảy ra khi cập nhật module';
      addToast(message, 'error');
    },
  });
};

export const useDeleteModule = () => {
  const queryClient = useQueryClient();
  const { addToast } = useToastStore();

  return useMutation({
    mutationFn: async (slug: string) => {
      const response = await apiClient.delete(`/api/v1/modules/${slug}`);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['modules'] });
      addToast('Xóa module thành công', 'success');
    },
    onError: (error: any) => {
      const message = error.response?.data?.error?.message || 'Có lỗi xảy ra khi xóa module';
      addToast(message, 'error');
    },
  });
};
