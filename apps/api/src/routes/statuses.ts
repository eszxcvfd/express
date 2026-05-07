import { Hono } from 'hono'
import { statusService } from '../services/status.service'

const router = new Hono()

router.get('/', async (c) => {
  const statuses = await statusService.listStatuses()
  return c.json({
    ok: true,
    data: statuses,
  })
})

export default router
