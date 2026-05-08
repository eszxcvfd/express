import { Hono } from 'hono'
import {
  ConfirmWarehouseInInputSchema,
  CreateGrInputSchema,
  InspectInputSchema,
  ResolveDefectInputSchema,
  StartReceivingInputSchema,
} from '@wms/shared'
import { db } from '../db'
import { requirePermission } from '../middleware/rbac'
import * as grService from '../services/goods-receipt.service'
import { Env } from '../index'

const router = new Hono<Env>()

router.get('/', requirePermission('goods-receipts:view'), async (c) => {
  try {
    const { status, statuses, warehouseId, purchaseOrderId, limit, offset } = c.req.query()
    const parsedStatuses = statuses ? statuses.split(',').map(s => s.trim()).filter(Boolean) : undefined
    const result = await grService.listReceipts(db, {
      status,
      statuses: parsedStatuses,
      warehouseId,
      purchaseOrderId,
      limit: limit ? Number(limit) : 20,
      offset: offset ? Number(offset) : 0,
    })
    return c.json({ ok: true, data: result })
  } catch (err: any) {
    const e = err?.error
    return c.json({ ok: false, error: e }, e?.status ?? 500)
  }
})

router.get('/:id', requirePermission('goods-receipts:view'), async (c) => {
  try {
    const id = c.req.param('id')!
    const result = await grService.getReceiptDetail(db, id)
    return c.json({ ok: true, data: result })
  } catch (err: any) {
    const e = err?.error
    return c.json({ ok: false, error: e }, e?.status ?? 500)
  }
})

router.get('/:id/labels', requirePermission('goods-receipts:view'), async (c) => {
  try {
    const id = c.req.param('id')!
    const result = await grService.getLabels(db, id)
    return c.json({ ok: true, data: result })
  } catch (err: any) {
    const e = err?.error
    return c.json({ ok: false, error: e }, e?.status ?? 500)
  }
})

router.post('/start-receiving', requirePermission('goods-receipts:create'), async (c) => {
  try {
    const user = c.get('user')
    const parsed = StartReceivingInputSchema.parse(await c.req.json())
    const result = await grService.startReceiving(db, parsed, user.id!)
    return c.json({ ok: true, data: result })
  } catch (err: any) {
    const e = err?.error
    if (!e && err?.name === 'ZodError') {
      return c.json({ ok: false, error: { status: 400, message: err.issues?.[0]?.message ?? 'Dữ liệu không hợp lệ' } }, 400)
    }
    return c.json({ ok: false, error: e }, e?.status ?? 500)
  }
})

router.post('/:id/inspect', requirePermission('goods-receipts:inspect'), async (c) => {
  try {
    const id = c.req.param('id')!
    const user = c.get('user')
    const parsed = InspectInputSchema.parse(await c.req.json())
    const result = await grService.recordInspection(db, id, parsed, user.id!)
    return c.json({ ok: true, data: result })
  } catch (err: any) {
    const e = err?.error
    if (!e && err?.name === 'ZodError') {
      return c.json({ ok: false, error: { status: 400, message: err.issues?.[0]?.message ?? 'Dữ liệu không hợp lệ' } }, 400)
    }
    return c.json({ ok: false, error: e }, e?.status ?? 500)
  }
})

router.post('/:id/handle-defect', requirePermission('goods-receipts:handle-defects'), async (c) => {
  try {
    const id = c.req.param('id')!
    const user = c.get('user')
    const result = await grService.handleDefect(db, id, user.id!)
    return c.json({ ok: true, data: result })
  } catch (err: any) {
    const e = err?.error
    return c.json({ ok: false, error: e }, e?.status ?? 500)
  }
})

router.post('/:id/resolve-defect', requirePermission('goods-receipts:resolve-defects'), async (c) => {
  try {
    const id = c.req.param('id')!
    const user = c.get('user')
    const parsed = ResolveDefectInputSchema.parse(await c.req.json())
    const result = await grService.resolveDefect(db, id, parsed, user.id!)
    return c.json({ ok: true, data: result })
  } catch (err: any) {
    const e = err?.error
    if (!e && err?.name === 'ZodError') {
      return c.json({ ok: false, error: { status: 400, message: err.issues?.[0]?.message ?? 'Dữ liệu không hợp lệ' } }, 400)
    }
    return c.json({ ok: false, error: e }, e?.status ?? 500)
  }
})

router.post('/:id/sign', requirePermission('goods-receipts:sign'), async (c) => {
  try {
    const id = c.req.param('id')!
    const user = c.get('user')
    const result = await grService.sign(db, id, user.id!)
    return c.json({ ok: true, data: result })
  } catch (err: any) {
    const e = err?.error
    return c.json({ ok: false, error: e }, e?.status ?? 500)
  }
})

router.post('/:id/create-gr', requirePermission('goods-receipts:create'), async (c) => {
  try {
    const id = c.req.param('id')!
    const user = c.get('user')
    const { force } = c.req.query()
    const parsed = CreateGrInputSchema.parse(await c.req.json())
    const result = await grService.createGrDocument(db, id, { ...parsed, force: force === 'true' }, user.id!)
    return c.json({ ok: true, data: result })
  } catch (err: any) {
    const e = err?.error
    if (!e && err?.name === 'ZodError') {
      return c.json({ ok: false, error: { status: 400, message: err.issues?.[0]?.message ?? 'Dữ liệu không hợp lệ' } }, 400)
    }
    return c.json({ ok: false, error: e }, e?.status ?? 500)
  }
})

router.post('/:id/confirm-labels', requirePermission('goods-receipts:label'), async (c) => {
  try {
    const id = c.req.param('id')!
    const user = c.get('user')
    const result = await grService.confirmLabels(db, id, user.id!)
    return c.json({ ok: true, data: result })
  } catch (err: any) {
    const e = err?.error
    return c.json({ ok: false, error: e }, e?.status ?? 500)
  }
})

router.post('/:id/complete-inspection', requirePermission('goods-receipts:complete-inspection'), async (c) => {
  try {
    const id = c.req.param('id')!
    const user = c.get('user')
    const result = await grService.completeInspection(db, id, user.id!)
    return c.json({ ok: true, data: result })
  } catch (err: any) {
    const e = err?.error
    return c.json({ ok: false, error: e }, e?.status ?? 500)
  }
})

router.post('/:id/start-warehousing', requirePermission('goods-receipts:warehouse-in'), async (c) => {
  try {
    const id = c.req.param('id')!
    const user = c.get('user')
    const result = await grService.startWarehousing(db, id, user.id!)
    return c.json({ ok: true, data: result })
  } catch (err: any) {
    const e = err?.error
    return c.json({ ok: false, error: e }, e?.status ?? 500)
  }
})

router.post('/:id/confirm-warehouse-in', requirePermission('goods-receipts:warehouse-in'), async (c) => {
  try {
    const id = c.req.param('id')!
    const user = c.get('user')
    const parsed = ConfirmWarehouseInInputSchema.parse(await c.req.json())
    const result = await grService.confirmWarehouseIn(db, id, parsed, user.id!)
    return c.json({ ok: true, data: result })
  } catch (err: any) {
    const e = err?.error
    if (!e && err?.name === 'ZodError') {
      return c.json({ ok: false, error: { status: 400, message: err.issues?.[0]?.message ?? 'Dữ liệu không hợp lệ' } }, 400)
    }
    return c.json({ ok: false, error: e }, e?.status ?? 500)
  }
})

export default router
