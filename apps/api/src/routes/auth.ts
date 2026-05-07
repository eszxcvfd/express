import { Hono } from 'hono'
import { addToBlocklist } from '../lib/jwt'

const router = new Hono()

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
