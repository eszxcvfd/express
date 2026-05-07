import { z } from 'zod'

export const ActionTypeSchema = z.enum(['created', 'updated', 'deleted', 'restored'])

export const AuditEntrySchema = z.object({
  id: z.string().uuid(),
  actorId: z.string(),
  actorName: z.string(),
  actionType: ActionTypeSchema,
  recordTable: z.string(),
  recordId: z.string().uuid(),
  diff: z.record(z.any()).optional(),
  createdAt: z.string().datetime(),
})
