import { Hono } from 'hono'
import type { Env } from '../index'
import { db } from '../db'
import { products, suppliers, warehouses, supplierProducts } from '../db/schema'
import { eq, and } from 'drizzle-orm'

const router = new Hono<Env>()

// GET /api/v1/products
router.get('/products', async (c) => {
  const rows = await db.select().from(products)
  return c.json({ ok: true, data: rows })
})

// GET /api/v1/suppliers
router.get('/suppliers', async (c) => {
  const rows = await db.select().from(suppliers)
  return c.json({ ok: true, data: rows })
})

// GET /api/v1/suppliers/:id/products
router.get('/suppliers/:id/products', async (c) => {
  const supplierId = c.req.param('id')
  const rows = await db
    .select({
      productId: supplierProducts.productId,
      productName: products.name,
      sku: products.sku,
      unit: products.unit,
      priceAtSupplier: supplierProducts.priceAtSupplier,
    })
    .from(supplierProducts)
    .innerJoin(products, eq(supplierProducts.productId, products.id))
    .where(and(eq(supplierProducts.supplierId, supplierId), eq(supplierProducts.isActive, true)))
  return c.json({ ok: true, data: rows })
})

// GET /api/v1/warehouses
router.get('/warehouses', async (c) => {
  const rows = await db.select().from(warehouses)
  return c.json({ ok: true, data: rows })
})

export default router
