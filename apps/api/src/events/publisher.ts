import { db } from '../db'
import { qstashEvents } from '../db/schema'
import { qstashClient } from '../lib/qstash'
import { v4 as uuidv4 } from 'uuid'
import { eq } from 'drizzle-orm'

export interface PublishEventOptions {
  eventType: string
  payload: any
}

export async function publishEvent({ eventType, payload }: PublishEventOptions) {
  const eventId = uuidv4()
  const timestamp = new Date().toISOString()

  const domainEvent = {
    eventId,
    eventType,
    version: '1.0',
    timestamp,
    payload,
  }

  // 1. Insert into qstash_events table with status='pending'
  const [eventRecord] = await db
    .insert(qstashEvents)
    .values({
      eventType,
      payload: domainEvent,
      status: 'pending',
    })
    .returning()

  try {
    // 2. POST to QStash API
    // Note: In a real world scenario, the destination would be another service or a webhook.
    // For this monorepo foundation, we might be sending it to our own webhook endpoints.
    // The specific topic or URL would usually be configured per eventType.
    // For now, we'll use a generic approach or a placeholder.
    
    const destination = process.env.API_BASE_URL + '/api/v1/webhooks/qstash/' + eventType.split('.')[0]
    
    const result = await qstashClient.publishJSON({
      url: destination,
      body: domainEvent,
    })

    // 3. Update row status='published' with qstash_message_id
    await db
      .update(qstashEvents)
      .set({
        qstashMessageId: result.messageId,
        status: 'published',
      })
      .where(eq(qstashEvents.id, eventRecord.id))

    return { success: true, messageId: result.messageId }
  } catch (error) {
    console.error('Failed to publish event to QStash:', error)
    
    // 4. On error set status='failed'
    await db
      .update(qstashEvents)
      .set({
        status: 'failed',
      })
      .where(eq(qstashEvents.id, eventRecord.id))

    throw error
  }
}
