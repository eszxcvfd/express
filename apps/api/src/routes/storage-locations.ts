import { eq } from 'drizzle-orm'
import { Hono } from 'hono'
import { db } from '../db'
import { storageLocations } from '../db/schema'
import { requirePermission } from '../middleware/rbac'
import { Env } from '../index'

const router = new Hono<Env>()

router.get('/', requirePermission('goods-receipts:view'), async (c) => {
  try {
    const { warehouseId } = c.req.query()
    if (!warehouseId) {
      return c.json({ ok: false, error: { status: 400, message: 'Thiếu warehouseId' } }, 400)
    }

    const rows = await db
      .select()
      .from(storageLocations)
      .where(eq(storageLocations.warehouseId, warehouseId))

    return c.json({ ok: true, data: rows })
  } catch (err: any) {
    const e = err?.error
    return c.json({ ok: false, error: e }, e?.status ?? 500)
  }
})

export default router
