import { and, desc, eq } from 'drizzle-orm'
import { Hono } from 'hono'
import { db } from '../db'
import { inventory, inventoryMovements, products } from '../db/schema'
import { requirePermission } from '../middleware/rbac'
import { Env } from '../index'

const router = new Hono<Env>()

router.get('/', requirePermission('goods-receipts:view'), async (c) => {
  try {
    const { warehouseId, productId } = c.req.query()
    const conditions = []
    if (warehouseId) conditions.push(eq(inventory.warehouseId, warehouseId))
    if (productId) conditions.push(eq(inventory.productId, productId))

    const whereClause = conditions.length ? and(...conditions) : undefined
    const rows = await db
      .select({
        id: inventory.id,
        warehouseId: inventory.warehouseId,
        productId: inventory.productId,
        productName: products.name,
        quantity: inventory.quantity,
        updatedAt: inventory.updatedAt,
      })
      .from(inventory)
      .leftJoin(products, eq(inventory.productId, products.id))
      .where(whereClause)

    return c.json({ ok: true, data: rows })
  } catch (err: any) {
    const e = err?.error
    return c.json({ ok: false, error: e }, e?.status ?? 500)
  }
})

router.get('/movements', requirePermission('goods-receipts:view'), async (c) => {
  try {
    const { warehouseId, productId, receiptId, limit, offset } = c.req.query()
    const conditions = []
    if (warehouseId) conditions.push(eq(inventoryMovements.warehouseId, warehouseId))
    if (productId) conditions.push(eq(inventoryMovements.productId, productId))
    if (receiptId) conditions.push(eq(inventoryMovements.referenceId, receiptId))

    const whereClause = conditions.length ? and(...conditions) : undefined
    const movementRows = await db
      .select()
      .from(inventoryMovements)
      .where(whereClause)
      .orderBy(desc(inventoryMovements.createdAt))
      .limit(limit ? Number(limit) : 20)
      .offset(offset ? Number(offset) : 0)

    return c.json({ ok: true, data: movementRows })
  } catch (err: any) {
    const e = err?.error
    return c.json({ ok: false, error: e }, e?.status ?? 500)
  }
})

export default router
