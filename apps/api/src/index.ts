import 'dotenv/config'
import { Hono } from 'hono'
import { serve } from '@hono/node-server'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import { rateLimitMiddleware } from './middleware/rate-limit'

export type Env = {
  Variables: {
    user: {
      sub: string
      name: string
      [key: string]: any
    }
    qstashPayload: any
  }
}

const app = new Hono<Env>()

app.use('*', logger())
app.use('*', cors())

import modulesRouter from './routes/modules'
import auditWebhookRouter from './routes/webhooks/audit'
import notificationWebhookRouter from './routes/webhooks/notification'
import notificationsRouter from './routes/notifications'
import auditRouter from './routes/audit'
import statusesRouter from './routes/statuses'
import authRouter from './routes/auth'
import mediaRouter from './routes/media'

import { authMiddleware } from './middleware/auth'
import { qstashVerifyMiddleware } from './middleware/qstash-verify'

app.get('/health', (c) => {
  return c.json({
    ok: true,
    data: {
      status: 'ok',
      timestamp: new Date().toISOString(),
    },
  })
})

app.use('/api/*', rateLimitMiddleware)

// Apply QStash signature verification to webhooks
app.use('/api/v1/webhooks/*', qstashVerifyMiddleware)

// Apply auth guard to all v1 routes except webhooks
app.use('/api/v1/*', async (c, next) => {
  if (c.req.path?.includes('/webhooks/')) {
    return await next()
  }
  return await authMiddleware(c, next)
})

app.route('/api/v1/modules', modulesRouter)
app.route('/api/v1/webhooks/audit', auditWebhookRouter)
app.route('/api/v1/webhooks/notification', notificationWebhookRouter)
app.route('/api/v1/notifications', notificationsRouter)
app.route('/api/v1/audit', auditRouter)
app.route('/api/v1/statuses', statusesRouter)
app.route('/api/v1/auth', authRouter)
app.route('/api/v1/media', mediaRouter)

export default app
