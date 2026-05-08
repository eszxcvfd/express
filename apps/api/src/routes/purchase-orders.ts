import { Hono } from 'hono'
import { requirePermission } from '../middleware/rbac'
import * as poService from '../services/purchase-order.service'
import { db } from '../db'
import { Env } from '../index'

const router = new Hono<Env>()

// GET /api/v1/purchase-orders
router.get('/', requirePermission('purchase-orders:view'), async (c) => {
  try {
    const user = c.get('user')
    const { status, supplierId, limit, offset } = c.req.query()
    const result = await poService.listOrders({
      status,
      supplierId,
      limit: limit ? Number(limit) : 20,
      offset: offset ? Number(offset) : 0,
    }, db, user.supplierId)
    return c.json({
      ok: true,
      data: { orders: result.orders, total: result.total },
    })
  } catch (err: any) {
    console.error('[PurchaseOrderRoute] listOrders error:', err)
    const e = err?.error || { status: 500, message: err.message || 'Internal Server Error' }
    return c.json({ ok: false, error: e }, e.status ?? 500)
  }
})

// GET /api/v1/purchase-orders/:id
router.get('/:id', requirePermission('purchase-orders:view'), async (c) => {
  try {
    const id = c.req.param('id')!
    const user = c.get('user')
    const detail = await poService.getOrderDetail(id, db, user.supplierId)
    return c.json({ ok: true, data: detail })
  } catch (err: any) {
    console.error('[PurchaseOrderRoute] getOrderDetail error:', err)
    const e = err?.error || { status: 500, message: err.message || 'Internal Server Error' }
    return c.json({ ok: false, error: e }, e.status ?? 500)
  }
})

// POST /api/v1/purchase-orders/:id/send (Admin only)
router.post('/:id/send', requirePermission('purchase-orders:manage'), async (c) => {
  try {
    const id = c.req.param('id')!
    const user = c.get('user')
    const order = await poService.sendOrderNow(db, id, user.id!)
    return c.json({ ok: true, data: order })
  } catch (err: any) {
    console.error('[PurchaseOrderRoute] sendOrderNow error:', err)
    const e = err?.error || { status: 500, message: err.message || 'Internal Server Error' }
    return c.json({ ok: false, error: e }, e.status ?? 500)
  }
})

// POST /api/v1/purchase-orders/:id/record-response
router.post('/:id/record-response', requirePermission('purchase-orders:respond'), async (c) => {
  try {
    const id = c.req.param('id')!
    const user = c.get('user')
    const body = await c.req.json()

    if (typeof body.hasStock !== 'boolean') {
      return c.json({ ok: false, error: { status: 400, message: 'Trường hasStock là bắt buộc và phải là boolean' } }, 400)
    }

    const result = await poService.recordResponse(db, id, user.id!, {
      hasStock: body.hasStock,
      responseNote: body.responseNote,
    }, user.supplierId, user.role)
    return c.json({ ok: true, data: result })
  } catch (err: any) {
    console.error('[PurchaseOrderRoute] recordResponse error:', err)
    const e = err?.error || { status: 500, message: err.message || 'Internal Server Error' }
    return c.json({ ok: false, error: e }, e.status ?? 500)
  }
})

// POST /api/v1/purchase-orders/:id/cancel
router.post('/:id/cancel', requirePermission('purchase-orders:cancel'), async (c) => {
  try {
    const id = c.req.param('id')!
    const user = c.get('user')
    const body = await c.req.json()

    if (!body.reason || body.reason.trim().length < 5) {
      return c.json({ ok: false, error: { status: 400, message: 'Lý do hủy đơn hàng phải có ít nhất 5 ký tự' } }, 400)
    }

    const order = await poService.cancelOrder(db, id, user.id!, body.reason, user.role)
    return c.json({ ok: true, data: order })
  } catch (err: any) {
    console.error('[PurchaseOrderRoute] cancelOrder error:', err)
    const e = err?.error || { status: 500, message: err.message || 'Internal Server Error' }
    return c.json({ ok: false, error: e }, e.status ?? 500)
  }
})



export default router
