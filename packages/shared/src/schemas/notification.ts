import { z } from 'zod'

export const NotificationSeverity = z.enum(['info', 'warning', 'error', 'success'])
export type NotificationSeverity = z.infer<typeof NotificationSeverity>

export const NotificationSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  message: z.string(),
  severity: NotificationSeverity,
  isRead: z.boolean(),
  createdAt: z.string().datetime(),
  targetUserId: z.string().optional(),
})

export const CreateNotificationSchema = NotificationSchema.omit({
  id: true,
  isRead: true,
  createdAt: true,
})
