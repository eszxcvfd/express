import { Hono } from 'hono'
import { db } from '../../db'
import { auditEntries, qstashEvents } from '../../db/schema'
import { eq, and } from 'drizzle-orm'
import { RecordCreatedEventSchema, RecordUpdatedEventSchema } from '@wms/shared'

const router = new Hono()

router.post('/', async (c) => {
  const messageId = c.req.header('Upstash-Message-Id')
  const payload = c.get('qstashPayload')

  if (!messageId) {
    return c.json({ ok: false, error: { code: 'BAD_REQUEST', message: 'Missing message ID' } }, 400)
  }

  // 1. Idempotency check
  const existing = await db.query.qstashEvents.findFirst({
    where: eq(qstashEvents.qstashMessageId, messageId),
  })

  if (existing && existing.status === 'processed') {
    return c.json({ ok: true, message: 'Already processed' })
  }

  try {
    // 2. Parse payload
    const { eventType, payload: data } = payload
    
    if (eventType === 'record.created') {
      const validated = RecordCreatedEventSchema.parse(payload)
      // Note: RecordCreatedEventSchema expects the FULL domain event structure
      // Insert into audit_entries
      await db.insert(auditEntries).values({
        recordId: validated.payload.id,
        recordTable: 'modules', // Simplified for now, or extract from eventType if needed
        actorId: 'system', // TODO: extract from event if available
        actorName: 'System',
        actionType: 'CREATE',
        diff: { after: validated.payload },
      })
    } else if (eventType === 'record.updated') {
      const validated = RecordUpdatedEventSchema.parse(payload)
      await db.insert(auditEntries).values({
        recordId: validated.payload.after.id,
        recordTable: 'modules',
        actorId: 'system',
        actorName: 'System',
        actionType: 'UPDATE',
        diff: validated.payload,
      })
    }

    // 3. Update or Insert qstash_events
    if (existing) {
      await db.update(qstashEvents)
        .set({
          status: 'processed',
          processedAt: new Date(),
        })
        .where(eq(qstashEvents.id, existing.id))
    } else {
      await db.insert(qstashEvents).values({
        eventType,
        payload,
        qstashMessageId: messageId,
        status: 'processed',
        processedAt: new Date(),
      })
    }

    return c.json({ ok: true })
  } catch (error) {
    console.error('Webhook processing error:', error)
    return c.json({ ok: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to process webhook' } }, 500)
  }
})

export default router
