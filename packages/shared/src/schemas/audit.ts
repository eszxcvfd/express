import { z } from 'zod'

// Keep backward-compat export used in types/index.ts
export const ActionTypeSchema = z.string()

export const AuditEntrySchema = z.object({
  id: z.string().uuid(),
  actorId: z.string(),
  actorName: z.string(),
  actionType: z.string(),
  recordTable: z.string(),
  recordId: z.string().uuid(),
  diff: z.record(z.any()).nullable().optional(),
  createdAt: z.string(),
})

