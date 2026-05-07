import { db } from '../db'
import { notifications } from '../db/schema'
import { eq, and, or, isNull, desc, count, sql } from 'drizzle-orm'

export class NotificationService {
  async listNotifications(userId: string, page = 1, limit = 20) {
    const offset = (page - 1) * limit

    const whereClause = and(
      eq(notifications.dismissed, 0),
      or(
        eq(notifications.targetUserId, userId),
        isNull(notifications.targetUserId)
      )
    )

    const [totalResult] = await db
      .select({ value: count() })
      .from(notifications)
      .where(whereClause)
    
    const total = Number(totalResult.value)

    const items = await db
      .select()
      .from(notifications)
      .where(whereClause)
      .orderBy(desc(notifications.createdAt))
      .limit(limit)
      .offset(offset)

    return {
      items,
      total,
    }
  }

  async dismissNotification(id: string, userId: string) {
    const [updated] = await db
      .update(notifications)
      .set({ dismissed: 1 })
      .where(
        and(
          eq(notifications.id, id),
          or(
            eq(notifications.targetUserId, userId),
            isNull(notifications.targetUserId)
          )
        )
      )
      .returning()

    if (!updated) {
      throw new Error('Notification not found or access denied')
    }

    return updated
  }

  async dismissAll(userId: string) {
    const result = await db
      .update(notifications)
      .set({ dismissed: 1 })
      .where(
        and(
          eq(notifications.dismissed, 0),
          or(
            eq(notifications.targetUserId, userId),
            isNull(notifications.targetUserId)
          )
        )
      )
      .returning({ id: notifications.id })

    return { dismissed: result.length }
  }
}

export const notificationService = new NotificationService()
