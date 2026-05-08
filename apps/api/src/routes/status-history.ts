import { Hono } from 'hono'
import { db } from '../db'
import { statusHistory, users } from '../db/schema'
import { eq, and, asc } from 'drizzle-orm'
import { Env } from '../index'

const router = new Hono<Env>()

const VALID_ENTITY_TYPES = ['import_plan', 'import_request', 'purchase_order', 'goods_receipt'] as const

router.get('/', async (c) => {
  const { entityType, entityId } = c.req.query()

  if (!entityType || !VALID_ENTITY_TYPES.includes(entityType as any)) {
    return c.json({
      ok: false,
      error: { status: 400, message: 'Loại thực thể không hợp lệ' }
    }, 400)
  }

  if (!entityId) {
    return c.json({
      ok: false,
      error: { status: 400, message: 'ID thực thể không được để trống' }
    }, 400)
  }

  const history = await db
    .select({
      id: statusHistory.id,
      entityType: statusHistory.entityType,
      entityId: statusHistory.entityId,
      actorId: statusHistory.actorId,
      actorName: users.fullName,
      actorRole: statusHistory.actorRole,
      action: statusHistory.action,
      fromStatus: statusHistory.fromStatus,
      toStatus: statusHistory.toStatus,
      reason: statusHistory.reason,
      createdAt: statusHistory.createdAt,
    })
    .from(statusHistory)
    .leftJoin(users, eq(users.id, statusHistory.actorId))
    .where(
      and(
        eq(statusHistory.entityType, entityType),
        eq(statusHistory.entityId, entityId)
      )
    )
    .orderBy(asc(statusHistory.createdAt))

  return c.json({ ok: true, data: { history } })
})

export default router
