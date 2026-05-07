import { Context, Next } from 'hono'
import { verifyToken, isBlocklisted } from '../lib/jwt'

/**
 * JWT Authentication Middleware
 * 
 * 1. Extracts Bearer token from Authorization header.
 * 2. Verifies token using jose (RS256).
 * 3. Checks if JTI is in Redis blocklist (logout/revoked tokens).
 * 4. On failure, returns 401 with Vietnamese session message.
 * 5. On success, sets 'user' in Hono context.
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
    
    // Check if JTI is blocklisted (revoked)
    if (payload.jti && await isBlocklisted(payload.jti)) {
      return c.json({
        success: false,
        message: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'
      }, 401)
    }

    c.set('user', payload)
    await next()
  } catch (err) {
    // Token expired or invalid
    return c.json({
      success: false,
      message: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'
    }, 401)
  }
}
