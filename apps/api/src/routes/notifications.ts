import { Hono } from 'hono'
import { notificationService } from '../services/notification.service'
import { Env } from '../index'

const router = new Hono<Env>()

router.get('/', async (c) => {
  const user = c.get('user')
  const page = Number(c.req.query('page')) || 1
  const limit = Number(c.req.query('limit')) || 20

  const result = await notificationService.listNotifications(user.sub, page, limit)

  return c.json({
    ok: true,
    data: result.items,
    meta: {
      page,
      limit,
      total: result.total,
    },
  })
})

router.patch('/:id/dismiss', async (c) => {
  const user = c.get('user')
  const id = c.req.param('id')

  try {
    const updated = await notificationService.dismissNotification(id, user.sub)
    return c.json({
      ok: true,
      data: updated,
    })
  } catch (err: any) {
    return c.json({
      ok: false,
      error: { code: 'NOT_FOUND', message: err.message },
    }, 404)
  }
})

router.patch('/dismiss-all', async (c) => {
  const user = c.get('user')
  const result = await notificationService.dismissAll(user.sub)
  return c.json({
    ok: true,
    data: result,
  })
})

export default router
