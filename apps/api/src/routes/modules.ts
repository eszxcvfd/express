import { Hono } from 'hono'
import { moduleService } from '../services/module.service'
import { Env } from '../index'
import { CreateModuleSchema, UpdateModuleSchema } from '@wms/shared'
import { z } from 'zod'

const router = new Hono<Env>()

router.get('/', async (c) => {
  const page = Number(c.req.query('page')) || 1
  const limit = Number(c.req.query('limit')) || 20
  const search = c.req.query('search')
  const isActiveStr = c.req.query('isActive')
  const isActive = isActiveStr === 'true' ? true : isActiveStr === 'false' ? false : undefined

  const result = await moduleService.listModules({ page, limit, search, isActive })
  return c.json({
    ok: true,
    data: result.data,
    meta: result.meta,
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
    const user = c.get('user')
    const newModule = await moduleService.createModule(validated, user ? {
      id: user.id,
      name: user.fullName,
      role: user.role
    } : undefined)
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
          message: (error as any).message,
        },
      }, 409)
    }

    return c.json({
      ok: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: (error as any).message,
      },
    }, 500)
  }
})

router.patch('/:slug', async (c) => {
  try {
    const slug = c.req.param('slug')
    const body = await c.req.json()
    const validated = UpdateModuleSchema.parse(body)
    const user = c.get('user')
    const updatedModule = await moduleService.updateModule(slug, validated, user ? {
      id: user.id,
      name: user.fullName,
      role: user.role
    } : undefined)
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

    if ((error as any).message === 'Không tìm thấy mô-đun') {
      return c.json({
        ok: false,
        error: {
          code: 'NOT_FOUND',
          message: (error as any).message,
        },
      }, 404)
    }

    return c.json({
      ok: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: (error as any).message,
      },
    }, 500)
  }
})

router.delete('/:slug', async (c) => {
  try {
    const slug = c.req.param('slug')
    const user = c.get('user')
    await moduleService.deleteModule(slug, user ? {
      id: user.id,
      name: user.fullName,
      role: user.role
    } : undefined)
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
