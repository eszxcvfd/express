import { Hono } from 'hono'
import { mediaService } from '../services/media.service'

const router = new Hono()

router.post('/sign', async (c) => {
  const body = await c.req.json()
  const { folder, publicId } = body

  if (!folder) {
    return c.json({
      ok: false,
      error: { code: 'BAD_REQUEST', message: 'thư mục là bắt buộc' }
    }, 400)
  }

  const result = mediaService.signUpload(folder, publicId)

  return c.json({
    ok: true,
    data: result
  })
})

export default router
