import { db } from '../db'
import { qstashEvents } from '../db/schema'
import { qstashClient } from '../lib/qstash'
import { v4 as uuidv4 } from 'uuid'
import { eq } from 'drizzle-orm'

export interface PublishEventOptions {
  eventType: string
  payload: any
  actor?: {
    id: string
    name: string
    role?: string
  }
  metadata?: {
    table?: string
  }
}

export async function publishEvent({ eventType, payload, actor, metadata }: PublishEventOptions) {
  const eventId = uuidv4()
  const timestamp = new Date().toISOString()

  const domainEvent = {
    eventId,
    eventType,
    version: '1.0' as const,
    timestamp,
    actor,
    metadata,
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
    const baseUrl = process.env.API_BASE_URL || 'http://localhost:' + (process.env.API_PORT || '3001')
    const destination = baseUrl + '/api/v1/webhooks/qstash/' + eventType.split('.')[0]
    
    // In local dev without ngrok, QStash cannot call us back. 
    // For production/staging, ensure API_BASE_URL is set correctly.
    let messageId = 'mock-id-' + eventId
    
    if (process.env.NODE_ENV === 'production' || process.env.API_BASE_URL) {
      const result = await qstashClient.publishJSON({
        url: destination,
        body: domainEvent,
      })
      messageId = result.messageId
    } else {
      console.warn(`[Local Dev] Skipping real QStash publish. Destination would be: ${destination}`)
    }

    // 3. Update row status='published' with qstash_message_id
    await db
      .update(qstashEvents)
      .set({
        qstashMessageId: messageId,
        status: 'published',
      })
      .where(eq(qstashEvents.id, eventRecord.id))

    return { success: true, messageId }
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
