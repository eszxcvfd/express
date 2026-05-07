import { useQuery } from '@tanstack/react-query';
import apiClient from '../api/client';
import { AuditEntrySchema } from '@wms/shared';
import { z } from 'zod';

export const useAuditTrail = (table: string, recordId: string) => {
  return useQuery({
    queryKey: ['audit', table, recordId],
    queryFn: async () => {
      const { data } = await apiClient.get(`/api/v1/audit/${table}/${recordId}`);
      return z.array(AuditEntrySchema).parse(data);
    },
    enabled: !!table && !!recordId,
  });
};
