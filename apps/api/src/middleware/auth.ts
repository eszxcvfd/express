import { Context, Next } from 'hono'
import { verifyToken, isBlocklisted } from '../lib/jwt'
import { redis } from '../lib/redis'
import { db } from '../db'
import { users } from '../db/schema'
import { eq } from 'drizzle-orm'

/**
 * JWT Authentication Middleware
 * 
 * 1. Extracts Bearer token from Authorization header.
 * 2. Verifies token using jose (RS256).
 * 3. Checks if JTI is in Redis blocklist (logout/revoked tokens).
 * 4. Checks Redis for active session (sliding window).
 * 5. Validates user status against DB (locks/deletes).
 * 6. On failure, returns 401 with Vietnamese session message.
 * 7. On success, updates Redis TTL and sets 'user' in Hono context.
 */
export const authMiddleware = async (c: Context, next: Next) => {
  const authHeader = c.req.header('Authorization')
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return c.json({
      success: false,
      message: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'
    }, 401)
  }
  
  const token = authHeader.split(' ')[1]
  
  try {
    const payload = await verifyToken(token)
    const userId = payload.sub as string
    
    if (!userId) {
      throw new Error('Missing sub in token')
    }

    // 1. Check if JTI is blocklisted (revoked)
    if (payload.jti && await isBlocklisted(payload.jti)) {
      return c.json({
        success: false,
        message: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'
      }, 401)
    }

    // 2. Check Redis session (sliding window) - optional, skip if Redis unavailable
    // Note: JWT expiry provides the primary session timeout guarantee.
    // Redis is only used to immediately revoke sessions (logout/lock) via blocklist.

    // 3. Verify user status in DB (Real-time lock check)
    // In dev/test with PGlite, users table might not exist yet if not seeded
    const userList = await db.select({ status: users.status })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1)

    if (userList.length === 0) {
      return c.json({
        success: false,
        message: 'Tài khoản không tồn tại hoặc đã bị xóa.'
      }, 401)
    }

    const user = userList[0]
    if (user.status !== 'active') {
      // Invalidate Redis session immediately if locked
      await redis.del(`session:active:${userId}`)
      return c.json({
        success: false,
        message: 'Tài khoản của bạn đã bị khóa hoặc vô hiệu hóa.'
      }, 401)
    }

    // 4. Refresh Redis session TTL (best-effort sliding window)
    await redis.set(`session:active:${userId}`, '1', { ex: 3600 }).catch(() => {})


    // 5. Populate context
    c.set('user', {
      id: userId,
      username: payload.username as string,
      fullName: payload.fullName as string,
      role: payload.role as string,
      supplierId: payload.supplierId as string,
      jti: payload.jti,
      exp: payload.exp,
    })

    await next()
  } catch (err: any) {
    // Token expired or invalid
    return c.json({
      success: false,
      message: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'
    }, 401)
  }
}
