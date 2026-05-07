import { useQuery } from '@tanstack/react-query'
import apiClient from '../api/client'
import { NotificationSchema } from '@wms/shared'
import { z } from 'zod'

const NotificationsResponseSchema = z.object({
  notifications: z.array(NotificationSchema),
  unreadCount: z.number(),
})

export const useNotifications = () => {
  return useQuery({
    queryKey: ['notifications'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/notifications');
      // The API returns { data: [...], meta: [...] }
      // We'll transform it for the bell component
      return {
        notifications: data.data || [],
        unreadCount: (data.data || []).length, // Simplified for now
      };
    },
    refetchInterval: 30000, // Poll every 30 seconds
  })
}
