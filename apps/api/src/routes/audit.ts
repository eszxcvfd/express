import { Hono } from 'hono'
import { auditService } from '../services/audit.service'

const router = new Hono()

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
