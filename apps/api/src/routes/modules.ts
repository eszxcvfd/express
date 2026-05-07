import { Hono } from 'hono'
import { moduleService } from '../services/module.service'
import { CreateModuleSchema, UpdateModuleSchema } from '@wms/shared'
import { z } from 'zod'

const router = new Hono()

router.get('/', async (c) => {
  const modules = await moduleService.listModules()
  return c.json({
    ok: true,
    data: modules,
  })
})

router.get('/:slug', async (c) => {
  const slug = c.req.param('slug')
  const module = await moduleService.getModuleBySlug(slug)
  if (!module) {
    return c.json({
      ok: false,
      error: {
        code: 'NOT_FOUND',
        message: 'Không tìm thấy mô-đun',
      },
    }, 404)
  }
  return c.json({
    ok: true,
    data: module,
  })
})

router.post('/', async (c) => {
  try {
    const body = await c.req.json()
    const validated = CreateModuleSchema.parse(body)
    const newModule = await moduleService.createModule(validated)
    return c.json({
      ok: true,
      data: newModule,
    }, 201)
  } catch (error) {
    if (error instanceof z.ZodError) {
      return c.json({
        ok: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Dữ liệu không hợp lệ',
          fields: error.flatten().fieldErrors,
        },
      }, 422)
    }
    
    if ((error as any).code === 'SLUG_EXISTS') {
      return c.json({
        ok: false,
        error: {
          code: 'SLUG_EXISTS',
          message: error.message,
        },
      }, 409)
    }

    return c.json({
      ok: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: error.message,
      },
    }, 500)
  }
})

router.patch('/:slug', async (c) => {
  try {
    const slug = c.req.param('slug')
    const body = await c.req.json()
    const validated = UpdateModuleSchema.parse(body)
    const updatedModule = await moduleService.updateModule(slug, validated)
    return c.json({
      ok: true,
      data: updatedModule,
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return c.json({
        ok: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Dữ liệu không hợp lệ',
          fields: error.flatten().fieldErrors,
        },
      }, 422)
    }

    if (error.message === 'Không tìm thấy mô-đun') {
      return c.json({
        ok: false,
        error: {
          code: 'NOT_FOUND',
          message: error.message,
        },
      }, 404)
    }

    return c.json({
      ok: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: error.message,
      },
    }, 500)
  }
})

router.delete('/:slug', async (c) => {
  try {
    const slug = c.req.param('slug')
    await moduleService.deleteModule(slug)
    return c.json({ ok: true }, 200)
  } catch (error) {
    if ((error as any).message === 'Không tìm thấy mô-đun') {
      return c.json({
        ok: false,
        error: { code: 'NOT_FOUND', message: (error as any).message },
      }, 404)
    }
    return c.json({
      ok: false,
      error: { code: 'INTERNAL_SERVER_ERROR', message: (error as any).message },
    }, 500)
  }
})

export default router
