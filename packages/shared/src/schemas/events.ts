import { z } from 'zod'

export const DomainEventSchema = <T extends z.ZodTypeAny>(payloadSchema: T) =>
  z.object({
    eventId: z.string().uuid(),
    eventType: z.string(),
    version: z.literal('1.0'),
    timestamp: z.string().datetime(),
    actor: z.object({
      id: z.string(),
      name: z.string(),
      role: z.string().optional(),
    }).optional(),
    metadata: z.object({
      table: z.string().optional(),
    }).optional(),
    payload: payloadSchema,
  })

export const RecordCreatedEventSchema = DomainEventSchema(z.record(z.any()))
export const RecordUpdatedEventSchema = DomainEventSchema(
  z.object({
    before: z.record(z.any()),
    after: z.record(z.any()),
  })
)
export const NotificationDispatchEventSchema = DomainEventSchema(
  z.object({
    title: z.string(),
    message: z.string(),
    severity: z.string(),
    targetUserId: z.string().optional(),
  })
)
