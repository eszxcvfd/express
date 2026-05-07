import { useQuery } from '@tanstack/react-query';
import apiClient from '../api/client';
import { ModuleSchema } from '@wms/shared';
import { z } from 'zod';

const PaginatedModulesSchema = z.object({
  data: z.array(ModuleSchema),
  meta: z.object({
    total: z.number(),
    page: z.number(),
    limit: z.number(),
    totalPages: z.number(),
  }).optional(),
});

export type PaginatedModules = z.infer<typeof PaginatedModulesSchema>;

interface UseModulesQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  statusId?: string;
  isActive?: boolean;
}

export const useModulesQuery = (params: UseModulesQueryParams) => {
  return useQuery({
    queryKey: ['modules', params],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/modules', {
        params: {
          page: params.page || 1,
          limit: params.limit || 20,
          search: params.search || '',
          statusId: params.statusId || '',
          isActive: params.isActive === undefined ? '' : params.isActive,
        },
      });
      // API returns { ok: true, data: [...] } - parse the inner data array
      return PaginatedModulesSchema.parse({ data: data.data, meta: data.meta });
    },
  });
};
