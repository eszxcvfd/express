import { Hono } from 'hono'
import { db } from '../../db'
import { Env } from '../../index'
import { auditEntries, qstashEvents } from '../../db/schema'
import { eq } from 'drizzle-orm'
import { RecordCreatedEventSchema, RecordUpdatedEventSchema } from '@wms/shared'

const router = new Hono<Env>()

router.post('/', async (c) => {
  const messageId = c.req.header('Upstash-Message-Id')
  const payload = c.get('qstashPayload')

  if (!messageId) {
    return c.json({ ok: false, error: { code: 'BAD_REQUEST', message: 'Thiếu ID tin nhắn' } }, 400)
  }

  // 1. Idempotency check
  const existing = await db.query.qstashEvents.findFirst({
    where: eq(qstashEvents.qstashMessageId, messageId),
  })

  if (existing && existing.status === 'processed') {
    return c.json({ ok: true, message: 'Đã được xử lý' })
  }

  try {
    // 2. Parse payload
    const { eventType, actor, metadata, payload: data } = payload as any
    const recordTable = metadata?.table || 'unknown'
    const actorId = actor?.id || 'system'
    const actorName = actor?.name || 'System'
    
    if (eventType === 'record.created') {
      const validated = RecordCreatedEventSchema.parse(payload)
      await db.insert(auditEntries).values({
        recordId: validated.payload.id,
        recordTable,
        actorId,
        actorName,
        actionType: 'CREATE',
        diff: { after: validated.payload },
      })
    } else if (eventType === 'record.updated') {
      const validated = RecordUpdatedEventSchema.parse(payload)
      await db.insert(auditEntries).values({
        recordId: validated.payload.after.id,
        recordTable,
        actorId,
        actorName,
        actionType: 'UPDATE',
        diff: validated.payload,
      })
    } else if (eventType === 'record.deleted') {
      await db.insert(auditEntries).values({
        recordId: data.id,
        recordTable,
        actorId,
        actorName,
        actionType: 'DELETE',
        diff: { before: data },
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
    return c.json({ ok: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Xử lý webhook thất bại' } }, 500)
  }
})

export default router
