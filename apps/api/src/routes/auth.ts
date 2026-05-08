import { Hono } from 'hono'
import { addToBlocklist, signAccessToken } from '../lib/jwt'
import { redis } from '../lib/redis'
import { userService } from '../services/user.service'
import { auditService } from '../services/audit.service'
import { LoginRequestSchema } from '@wms/shared'
import { z } from 'zod'
import { Env } from '../index'

const router = new Hono<Env>()

router.post('/login', async (c) => {
  try {
    const body = await c.req.json()
    const { username, password } = LoginRequestSchema.parse(body)
    
    const user = await userService.findByUsername(username)
    
    if (!user) {
      return c.json({ 
        ok: false, 
        error: { code: 'INVALID_CREDENTIALS', message: 'Tên đăng nhập hoặc mật khẩu không chính xác' } 
      }, 401)
    }

    if (user.status === 'locked') {
      return c.json({
        ok: false,
        error: { code: 'ACCOUNT_LOCKED', message: 'Tài khoản đã bị khóa' }
      }, 401)
    }

    if (user.status !== 'active') {
      return c.json({
        ok: false,
        error: { code: 'ACCOUNT_INACTIVE', message: 'Tài khoản không hoạt động' }
      }, 401)
    }

    const isMatch = await userService.verifyPassword(password, user.passwordHash)
    
    if (!isMatch) {
      return c.json({ 
        ok: false, 
        error: { code: 'INVALID_CREDENTIALS', message: 'Tên đăng nhập hoặc mật khẩu không chính xác' } 
      }, 401)
    }
    
    const token = await signAccessToken(user.id, user.username, user.fullName, user.role, user.supplierId)
    
    // Initialize sliding session in Redis
    await redis.set(`session:active:${user.id}`, '1', { ex: 3600 })

    // Audit Log
    await auditService.createAuditEntry({
      recordId: user.id,
      recordTable: 'users',
      actorId: user.id,
      actorName: user.fullName,
      actionType: 'LOGIN',
      diff: { username: user.username, role: user.role }
    })

    const { passwordHash, ...safeUser } = user

    return c.json({
      ok: true,
      data: {
        token,
        user: safeUser
      }
    })
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return c.json({ ok: false, error: { code: 'VALIDATION_ERROR', message: 'Dữ liệu không hợp lệ', fields: error.flatten().fieldErrors } }, 422)
    }
    return c.json({ ok: false, error: { code: 'BAD_REQUEST', message: error.message } }, 400)
  }
})

router.post('/logout', async (c) => {
  const user = c.get('user')
  
  if (user && user.jti) {
    const now = Math.round(Date.now() / 1000)
    const remainingTtl = user.exp ? user.exp - now : 3600
    
    if (remainingTtl > 0) {
      await addToBlocklist(user.jti, remainingTtl)
    }

    // Clear active session
    await redis.del(`session:active:${user.id}`)

    // Audit Log
    await auditService.createAuditEntry({
      recordId: user.id,
      recordTable: 'users',
      actorId: user.id,
      actorName: user.fullName || 'Unknown',
      actionType: 'LOGOUT'
    })
  }

  return c.json({
    ok: true,
    message: 'Đã đăng xuất thành công'
  })
})

router.get('/me', async (c) => {
  const payload = c.get('user')
  const user = await userService.findById(payload.id)

  if (!user) {
    return c.json({ ok: false, error: { code: 'NOT_FOUND', message: 'Không tìm thấy người dùng' } }, 404)
  }

  const { passwordHash, ...safeUser } = user

  return c.json({
    ok: true,
    data: {
      user: safeUser
    }
  })
})

export default router
