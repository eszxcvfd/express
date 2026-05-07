import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock dependencies
vi.mock('../../src/middleware/rate-limit', () => ({
  rateLimitMiddleware: async (c: any, next: any) => await next(),
}))

vi.mock('../../src/middleware/auth', () => ({
  authMiddleware: async (c: any, next: any) => {
    c.set('user', { sub: 'user-1', name: 'Test' })
    await next()
  },
}))

vi.mock('../../src/services/status.service', () => ({
  statusService: {
    listStatuses: vi.fn(),
  },
}))

import app from '../../src/index'
import { statusService } from '../../src/services/status.service'

describe('Document Statuses API Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('GET /api/v1/statuses', () => {
    it('should return 200 and list of statuses', async () => {
      const mockStatuses = [
        { code: 'DRAFT', labelVi: 'Nháp', badgeColor: 'gray', badgeTextColor: 'white' },
        { code: 'PUBLISHED', labelVi: 'Đã xuất bản', badgeColor: 'green', badgeTextColor: 'white' },
      ]
      ;(statusService.listStatuses as any).mockResolvedValue(mockStatuses)

      const res = await app.request('/api/v1/statuses')
      expect(res.status).toBe(200)
      const body = await res.json()
      expect(body.ok).toBe(true)
      expect(body.data).toEqual(mockStatuses)
      expect(statusService.listStatuses).toHaveBeenCalled()
    })
  })
})
