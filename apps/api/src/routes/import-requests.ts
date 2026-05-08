import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { RejectRequestSchema } from '@wms/shared'
import { requirePermission } from '../middleware/rbac'
import * as importRequestService from '../services/import-request.service'
import { Env } from '../index'

const router = new Hono<Env>()

// GET /api/v1/import-requests - Liệt kê phiếu yêu cầu nhập hàng
router.get('/', requirePermission('import-requests:view'), async (c) => {
  const { status, search, limit, offset, page } = c.req.query()
  const limitNum = limit ? parseInt(limit) : 20
  const offsetNum = page ? (parseInt(page) - 1) * limitNum : (offset ? parseInt(offset) : 0)
  try {
    const result = await importRequestService.listRequests({
      status,
      search,
      limit: limitNum,
      offset: offsetNum,
    })
    return c.json({ ok: true, data: result })
  } catch (err: any) {
    if (err.error?.status) return c.json(err, err.error.status)
    throw err
  }
})

// GET /api/v1/import-requests/:id - Chi tiết phiếu yêu cầu
router.get('/:id', requirePermission('import-requests:view'), async (c) => {
  const id = c.req.param('id')!
  try {
    const detail = await importRequestService.getRequestDetail(id)
    return c.json({ ok: true, data: detail })
  } catch (err: any) {
    if (err.error?.status) return c.json(err, err.error.status)
    throw err
  }
})

// POST /api/v1/import-requests/:id/approve - Giám đốc kho duyệt
router.post('/:id/approve', requirePermission('import-requests:approve'), async (c) => {
  const id = c.req.param('id')!
  const user = c.get('user')
  try {
    const result = await importRequestService.approveRequest(id, user.id)
    return c.json({ ok: true, data: result.request })
  } catch (err: any) {
    if (err.error?.status) return c.json(err, err.error.status)
    throw err
  }
})

// POST /api/v1/import-requests/:id/reject - Giám đốc kho từ chối
router.post('/:id/reject', requirePermission('import-requests:reject'), zValidator('json', RejectRequestSchema), async (c) => {
  const id = c.req.param('id')!
  const user = c.get('user')
  const { reason } = c.req.valid('json')
  try {
    const result = await importRequestService.rejectRequest(id, user.id, reason)
    return c.json({ ok: true, data: result })
  } catch (err: any) {
    if (err.error?.status) return c.json(err, err.error.status)
    throw err
  }
})

export default router
