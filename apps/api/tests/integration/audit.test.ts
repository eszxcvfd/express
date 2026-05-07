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

vi.mock('../../src/services/audit.service', () => ({
  auditService: {
    listAuditEntries: vi.fn(),
  },
}))

import app from '../../src/index'
import { auditService } from '../../src/services/audit.service'

describe('Audit API Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('GET /api/v1/audit/:table/:recordId', () => {
    it('should return 200 and audit entries', async () => {
      const mockEntries = [
        { id: 'a1', recordTable: 'modules', recordId: 'r1', actorName: 'System', actionType: 'CREATE', createdAt: new Date() },
      ]
      ;(auditService.listAuditEntries as any).mockResolvedValue(mockEntries)

      const res = await app.request('/api/v1/audit/modules/r1')
      expect(res.status).toBe(200)
      const body = await res.json()
      expect(body.ok).toBe(true)
      expect(body.data).toEqual(mockEntries.map(e => ({
        ...e,
        createdAt: e.createdAt.toISOString()
      })))
      expect(auditService.listAuditEntries).toHaveBeenCalledWith('modules', 'r1')
    })
  })
})
