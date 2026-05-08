import { Hono } from 'hono'
import { auditService } from '../services/audit.service'
import { requirePermission } from '../middleware/rbac'
import { Env } from '../index'

const router = new Hono<Env>()

// GET /api/v1/audit - List all audit entries (Admin/Authorized only)
router.get('/', requirePermission('audit:view'), async (c) => {
  const { page, limit, actorId, actionType, dateFrom, dateTo } = c.req.query()
  const pageNum = Number(page) || 1
  const limitNum = Number(limit) || 50
  const offset = (pageNum - 1) * limitNum

  const result = await auditService.listAllAuditEntries({
    limit: limitNum,
    offset,
    actorId,
    actionType,
    dateFrom,
    dateTo
  })

  return c.json({
    ok: true,
    data: result.entries,
    meta: {
      total: result.total,
      page: pageNum,
      limit: limitNum
    }
  })
})

router.get('/:table/:recordId', async (c) => {
  const table = c.req.param('table')
  const recordId = c.req.param('recordId')

  const entries = await auditService.listAuditEntries(table, recordId)

  return c.json({
    ok: true,
    data: entries,
  })
})

export default router
