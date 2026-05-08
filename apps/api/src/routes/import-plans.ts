import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { CreateImportPlanSchema, SubmitPlanSchema, RejectPlanSchema } from '@wms/shared'
import { requirePermission } from '../middleware/rbac'
import * as importPlanService from '../services/import-plan.service'
import { Env } from '../index'

const router = new Hono<Env>()

// POST /api/v1/import-plans - Tạo kế hoạch mới
router.post('/', requirePermission('import-plans:create'), zValidator('json', CreateImportPlanSchema), async (c) => {
  const user = c.get('user')
  const body = c.req.valid('json')
  try {
    const plan = await importPlanService.createPlan(user.id, body)
    return c.json({ ok: true, data: { plan } }, 201)
  } catch (err: any) {
    if (err.error?.status) return c.json(err, err.error.status)
    throw err
  }
})

// GET /api/v1/import-plans - Liệt kê kế hoạch
router.get('/', requirePermission('import-plans:view'), async (c) => {
  const user = c.get('user')
  const { status, search, limit, offset } = c.req.query()
  try {
    const result = await importPlanService.listPlans(
      {
        status,
        search,
        limit: limit ? parseInt(limit) : 20,
        offset: offset ? parseInt(offset) : 0,
      },
      user.id,
      user.role
    )
    return c.json({ ok: true, data: result })
  } catch (err: any) {
    if (err.error?.status) return c.json(err, err.error.status)
    throw err
  }
})

// GET /api/v1/import-plans/:id - Chi tiết kế hoạch
router.get('/:id', requirePermission('import-plans:view'), async (c) => {
  const id = c.req.param('id')!
  try {
    const detail = await importPlanService.getPlanDetail(id)
    return c.json({ ok: true, data: detail })
  } catch (err: any) {
    if (err.error?.status) return c.json(err, err.error.status)
    throw err
  }
})

// POST /api/v1/import-plans/:id/submit - Gửi kế hoạch duyệt
router.post('/:id/submit', requirePermission('import-plans:create'), zValidator('json', SubmitPlanSchema), async (c) => {
  const id = c.req.param('id')!
  const user = c.get('user')
  try {
    const plan = await importPlanService.submitPlan(id, user.id)
    return c.json({ ok: true, data: { plan } })
  } catch (err: any) {
    if (err.error?.status) return c.json(err, err.error.status)
    throw err
  }
})

// POST /api/v1/import-plans/:id/approve - Kế toán duyệt
router.post('/:id/approve', requirePermission('import-plans:approve'), async (c) => {
  const id = c.req.param('id')!
  const user = c.get('user')
  try {
    const result = await importPlanService.approvePlan(id, user.id)
    return c.json({ ok: true, data: result })
  } catch (err: any) {
    if (err.error?.status) return c.json(err, err.error.status)
    throw err
  }
})

// POST /api/v1/import-plans/:id/reject - Kế toán từ chối
router.post('/:id/reject', requirePermission('import-plans:reject'), zValidator('json', RejectPlanSchema), async (c) => {
  const id = c.req.param('id')!
  const user = c.get('user')
  const { reason } = c.req.valid('json')
  try {
    const plan = await importPlanService.rejectPlan(id, user.id, reason)
    return c.json({ ok: true, data: { plan } })
  } catch (err: any) {
    if (err.error?.status) return c.json(err, err.error.status)
    throw err
  }
})

export default router
