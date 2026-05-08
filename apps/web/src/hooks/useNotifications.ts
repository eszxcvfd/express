import { useQuery } from '@tanstack/react-query'
import apiClient from '../api/client'
import { NotificationSchema } from '@wms/shared'
import { z } from 'zod'

export type NotificationItem = z.infer<typeof NotificationSchema>

export const useNotifications = () => {
  return useQuery({
    queryKey: ['notifications'],
    queryFn: async (): Promise<{ notifications: NotificationItem[]; unreadCount: number }> => {
      const { data } = await apiClient.get('/api/v1/notifications');
      return {
        notifications: (data.data || []) as NotificationItem[],
        unreadCount: (data.data || []).length,
      };
    },
    refetchInterval: 30000,
  })
}
