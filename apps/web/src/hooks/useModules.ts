import { useQuery } from '@tanstack/react-query'
import apiClient from '../api/client'
import { ModuleSchema } from '@wms/shared'
import { z } from 'zod'

const ModulesResponseSchema = z.array(ModuleSchema)
type Module = z.infer<typeof ModuleSchema>

export const useModules = () => {
  return useQuery({
    queryKey: ['modules'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/modules');
      const parsed = ModulesResponseSchema.parse(data.data);
      return parsed;
    },
    select: (data) => [...data].sort((a, b) => a.navOrder - b.navOrder),
  })
}
