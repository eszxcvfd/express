import { Hono } from 'hono'
import { db } from '../../db'
import { notifications, qstashEvents } from '../../db/schema'
import { eq } from 'drizzle-orm'
import { NotificationDispatchEventSchema } from '@wms/shared'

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
    const validated = NotificationDispatchEventSchema.parse(payload)
    
    // 3. Insert into notifications
    await db.insert(notifications).values({
      severity: validated.payload.severity,
      messageVi: validated.payload.message,
      targetUserId: validated.payload.targetUserId || null,
      dismissed: false,
    })

    // 4. Update or Insert qstash_events
    if (existing) {
      await db.update(qstashEvents)
        .set({
          status: 'processed',
          processedAt: new Date(),
        })
        .where(eq(qstashEvents.id, existing.id))
    } else {
      await db.insert(qstashEvents).values({
        eventType: validated.eventType,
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
