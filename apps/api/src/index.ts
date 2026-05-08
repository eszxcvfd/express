import './env'
import { Hono } from 'hono'
import { serve } from '@hono/node-server'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import { rateLimitMiddleware } from './middleware/rate-limit'

export type Env = {
  Variables: {
    user: {
      id: string
      username: string
      fullName: string
      role: string
      supplierId?: string
      [key: string]: any
    }
    qstashPayload: any
  }
}

const app = new Hono<Env>()

app.onError((err, c) => {
  console.error('SERVER_ERROR:', err)
  return c.json({ ok: false, error: { code: 'INTERNAL_SERVER_ERROR', message: err.message } }, 500)
})

app.use('*', logger())
app.use('*', cors({
  origin: (process.env.CORS_ORIGIN || 'http://localhost:5173').split(','),
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
}))

import modulesRouter from './routes/modules'
import auditWebhookRouter from './routes/webhooks/audit'
import notificationWebhookRouter from './routes/webhooks/notification'
import notificationsRouter from './routes/notifications'
import auditRouter from './routes/audit'
import statusesRouter from './routes/statuses'
import authRouter from './routes/auth'
import mediaRouter from './routes/media'
import usersRouter from './routes/users'
import purchaseOrdersRouter from './routes/purchase-orders'
import internalSchedulerRouter from './routes/internal/scheduler'
import statusHistoryRouter from './routes/status-history'
import importPlansRouter from './routes/import-plans'
import importRequestsRouter from './routes/import-requests'
import referenceDataRouter from './routes/reference-data'
import goodsReceiptsRouter from './routes/goods-receipts'
import storageLocationsRouter from './routes/storage-locations'
import inventoryRouter from './routes/inventory'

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

// Apply auth guard to all v1 routes except webhooks and login
app.use('/api/v1/*', async (c, next) => {
  if (
    c.req.path?.includes('/webhooks/') || 
    c.req.path?.includes('/internal/') ||
    c.req.path?.endsWith('/auth/login')
  ) {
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
app.route('/api/v1/users', usersRouter)
app.route('/api/v1/purchase-orders', purchaseOrdersRouter)
app.route('/api/v1/internal/scheduler', internalSchedulerRouter)
app.route('/api/v1/status-history', statusHistoryRouter)
app.route('/api/v1/import-plans', importPlansRouter)
app.route('/api/v1/import-requests', importRequestsRouter)
app.route('/api/v1', referenceDataRouter)
app.route('/api/v1/goods-receipts', goodsReceiptsRouter)
app.route('/api/v1/storage-locations', storageLocationsRouter)
app.route('/api/v1/inventory', inventoryRouter)

app.all('*', (c) => {
  return c.json({ ok: false, message: 'Không tìm thấy' }, 404)
})

export default app
