import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock dependencies before importing app
vi.mock('../../src/lib/redis', () => ({
  redis: {
    get: vi.fn(),
    set: vi.fn(),
  },
}))

vi.mock('../../src/middleware/rate-limit', () => ({
  rateLimitMiddleware: async (c: any, next: any) => await next(),
}))

vi.mock('../../src/middleware/auth', () => ({
  authMiddleware: async (c: any, next: any) => {
    c.set('user', { sub: 'test-user', name: 'Test' })
    await next()
  },
}))

vi.mock('../../src/lib/qstash', () => ({
  qstashClient: {
    publishJSON: vi.fn(),
  },
}))

import app from '../../src/index'

// Mock the service
vi.mock('../../src/services/module.service', () => ({
  moduleService: {
    listModules: vi.fn(),
    createModule: vi.fn(),
    updateModule: vi.fn(),
    getModuleBySlug: vi.fn(),
  },
}))

import { moduleService } from '../../src/services/module.service'

describe('Modules API Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('GET /health', () => {
    it('should return 200 and ok:true', async () => {
      const res = await app.request('/health')
      expect(res.status).toBe(200)
      const body = await res.json()
      expect(body.ok).toBe(true)
      expect(body.data.status).toBe('ok')
    })
  })

  describe('GET /api/v1/modules', () => {
    it('should return 200 and list of modules', async () => {
      const mockModules = [{ slug: 'a', navOrder: 1 }]
      ;(moduleService.listModules as any).mockResolvedValue({
        data: mockModules,
        meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
      })

      const res = await app.request('/api/v1/modules')
      expect(res.status).toBe(200)
      const body = await res.json()
      expect(body.ok).toBe(true)
      expect(body.data).toEqual(mockModules)
    })
  })

  describe('POST /api/v1/modules', () => {
    it('should return 201 on success', async () => {
      const input = {
        slug: 'test',
        displayNameVi: 'Test',
        navOrder: 1,
        routePath: '/test',
        enabled: true,
      }
      const mockNew = { ...input, id: 'id', enabled: true, createdAt: new Date().toISOString() }
      ;(moduleService.createModule as any).mockResolvedValue(mockNew)

      const res = await app.request('/api/v1/modules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })

      expect(res.status).toBe(201)
      const body = await res.json()
      expect(body.ok).toBe(true)
      expect(body.data).toEqual(mockNew)
    })

    it('should return 409 on duplicate slug', async () => {
      const input = {
        slug: 'duplicate',
        displayNameVi: 'Dup',
        navOrder: 1,
        routePath: '/dup',
        enabled: true,
      }
      const error = new Error('Mã mô-đun đã tồn tại')
      ;(error as any).code = 'SLUG_EXISTS'
      ;(moduleService.createModule as any).mockRejectedValue(error)

      const res = await app.request('/api/v1/modules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })

      expect(res.status).toBe(409)
      const body = await res.json()
      expect(body.ok).toBe(false)
      expect(body.error.code).toBe('SLUG_EXISTS')
    })

    it('should return 422 on invalid slug', async () => {
      const input = {
        slug: 'INVALID_SLUG', // Uppercase not allowed by regex
        displayNameVi: 'Invalid',
        navOrder: 1,
        routePath: '/invalid',
      }

      const res = await app.request('/api/v1/modules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })

      expect(res.status).toBe(422)
      const body = await res.json()
      expect(body.ok).toBe(false)
      expect(body.error.code).toBe('VALIDATION_ERROR')
    })
  })

  describe('PATCH /api/v1/modules/:slug', () => {
    it('should return 200 on success', async () => {
      const data = { displayNameVi: 'Updated' }
      const mockUpdated = { slug: 'test', ...data }
      ;(moduleService.updateModule as any).mockResolvedValue(mockUpdated)

      const res = await app.request('/api/v1/modules/test', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })

      expect(res.status).toBe(200)
      const body = await res.json()
      expect(body.ok).toBe(true)
      expect(body.data).toEqual(mockUpdated)
    })

    it('should return 404 if not found', async () => {
      ;(moduleService.updateModule as any).mockRejectedValue(new Error('Không tìm thấy mô-đun'))

      const res = await app.request('/api/v1/modules/non-existent', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ displayNameVi: 'x' }),
      })

      expect(res.status).toBe(404)
      const body = await res.json()
      expect(body.ok).toBe(false)
      expect(body.error.code).toBe('NOT_FOUND')
    })
  })
})
