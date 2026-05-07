import { z } from 'zod'
import * as common from '../schemas/common'
import * as module from '../schemas/module'
import * as notification from '../schemas/notification'
import * as audit from '../schemas/audit'
import * as status from '../schemas/status'
import * as events from '../schemas/events'

export type PaginationMeta = z.infer<typeof common.PaginationMetaSchema>
export type AppError = z.infer<typeof common.ErrorSchema>
export type ApiResponse<T> = {
  ok: boolean
  data?: T
  error?: AppError
  meta?: PaginationMeta
}

export type Module = z.infer<typeof module.ModuleSchema>
export type CreateModule = z.infer<typeof module.CreateModuleSchema>
export type UpdateModule = z.infer<typeof module.UpdateModuleSchema>

export type Notification = z.infer<typeof notification.NotificationSchema>
export type CreateNotification = z.infer<typeof notification.CreateNotificationSchema>

export type ActionType = z.infer<typeof audit.ActionTypeSchema>
export type AuditEntry = z.infer<typeof audit.AuditEntrySchema>

export type DocumentStatus = z.infer<typeof status.DocumentStatusSchema>

export type DomainEvent<T> = {
  eventId: string
  eventType: string
  version: '1.0'
  timestamp: string
  payload: T
}
export type RecordCreatedEvent = z.infer<typeof events.RecordCreatedEventSchema>
export type RecordUpdatedEvent = z.infer<typeof events.RecordUpdatedEventSchema>
export type NotificationDispatchEvent = z.infer<typeof events.NotificationDispatchEventSchema>
