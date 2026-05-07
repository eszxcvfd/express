import { Hono } from 'hono'
import { addToBlocklist, signAccessToken } from '../lib/jwt'
import { redis } from '../lib/redis'

const router = new Hono()

router.post('/login', async (c) => {
  const { username, password } = await c.req.json()
  
  // TODO: Replace with real DB authentication
  if (username === 'admin' && password === 'admin123') {
    const userId = 'user-123'
    const fullName = 'Người quản trị'
    const role = 'system_administrator'
    
    const token = await signAccessToken(userId, username, fullName, role)
    
    // Initialize sliding session in Redis
    await redis.set(`session:active:${userId}`, '1', { ex: 3600 })

    return c.json({
      ok: true,
      data: {
        token,
        user: { 
          id: userId, 
          username,
          fullName,
          role,
          email: 'admin@wms.com'
        }
      }
    })
  }
  
  return c.json({ 
    ok: false, 
    message: 'Tên đăng nhập hoặc mật khẩu không chính xác' 
  }, 401)
})


router.post('/logout', async (c) => {
  const user = c.get('user')
  
  if (user && user.jti) {
    const now = Math.round(Date.now() / 1000)
    const remainingTtl = user.exp ? user.exp - now : 3600
    
    if (remainingTtl > 0) {
      await addToBlocklist(user.jti, remainingTtl)
    }
  }

  return c.json({
    ok: true,
    message: 'Đã đăng xuất thành công'
  })
})

export default router
