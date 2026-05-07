import { useQuery } from '@tanstack/react-query';
import apiClient from '../api/client';
import { ModuleSchema } from '@wms/shared';
import { z } from 'zod';

export const useModuleDetail = (slug: string) => {
  return useQuery({
    queryKey: ['module', slug],
    queryFn: async () => {
      const { data } = await apiClient.get(`/api/v1/modules/${slug}`);
      return ModuleSchema.parse(data.data);
    },
    enabled: !!slug,
    refetchOnMount: 'always',
    staleTime: 0,
  });
};
