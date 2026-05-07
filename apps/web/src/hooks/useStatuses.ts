import { useQuery } from '@tanstack/react-query';
import apiClient from '../api/client';
import { z } from 'zod';

const StatusSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  type: z.string(),
});

const StatusesResponseSchema = z.array(StatusSchema);

export type Status = z.infer<typeof StatusSchema>;

export const useStatuses = () => {
  return useQuery({
    queryKey: ['statuses'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/statuses');
      return StatusesResponseSchema.parse(data);
    },
    staleTime: Infinity, // Statuses rarely change
  });
};
