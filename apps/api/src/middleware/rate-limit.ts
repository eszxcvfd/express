import { Context, Next } from 'hono'
import { redis } from '../lib/redis'
import { Ratelimit } from '@upstash/ratelimit'

const ratelimit = new Ratelimit({
  redis: redis,
  limiter: Ratelimit.slidingWindow(60, '1 m'),
  analytics: true,
  prefix: 'ratelimit',
})

export const rateLimitMiddleware = async (c: Context, next: Next) => {
  const ip = c.req.header('x-forwarded-for') || '127.0.0.1'
  
  const { success, limit, reset, remaining } = await ratelimit.limit(ip)
  
  c.header('X-RateLimit-Limit', limit.toString())
  c.header('X-RateLimit-Remaining', remaining.toString())
  c.header('X-RateLimit-Reset', reset.toString())

  if (!success) {
    return c.json({ ok: false, error: { code: 'TOO_MANY_REQUESTS', message: 'Too many requests' } }, 429)
  }
  
  await next()
}
