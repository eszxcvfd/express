import { Hono } from 'hono'
import { addToBlocklist, signAccessToken } from '../lib/jwt'

const router = new Hono()

router.post('/login', async (c) => {
  const { username, password } = await c.req.json()
  
  if (username === 'admin' && password === 'admin123') {
    const token = await signAccessToken('user-123', 'Người quản trị')
    return c.json({
      ok: true,
      data: {
        token,
        user: { 
          id: 'user-123', 
          name: 'Người quản trị',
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
