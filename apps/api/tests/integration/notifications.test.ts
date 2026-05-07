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

vi.mock('../../src/services/notification.service', () => ({
  notificationService: {
    listNotifications: vi.fn(),
    dismissNotification: vi.fn(),
    dismissAll: vi.fn(),
  },
}))

import app from '../../src/index'
import { notificationService } from '../../src/services/notification.service'

describe('Notifications API Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('GET /api/v1/notifications', () => {
    it('should return 200 and paginated notifications', async () => {
      const mockResult = {
        items: [{ id: 'n1', messageVi: 'Test' }],
        total: 1,
      }
      ;(notificationService.listNotifications as any).mockResolvedValue(mockResult)

      const res = await app.request('/api/v1/notifications?page=1&limit=20')
      expect(res.status).toBe(200)
      const body = await res.json()
      expect(body.ok).toBe(true)
      expect(body.data).toEqual(mockResult.items)
      expect(body.meta.total).toBe(1)
    })
  })

  describe('PATCH /api/v1/notifications/:id/dismiss', () => {
    it('should return 200 on success', async () => {
      ;(notificationService.dismissNotification as any).mockResolvedValue({ id: 'n1', dismissed: true })

      const res = await app.request('/api/v1/notifications/n1/dismiss', {
        method: 'PATCH',
      })

      expect(res.status).toBe(200)
      const body = await res.json()
      expect(body.ok).toBe(true)
      expect(notificationService.dismissNotification).toHaveBeenCalledWith('n1', 'user-1')
    })

    it('should return 404 on failure', async () => {
      ;(notificationService.dismissNotification as any).mockRejectedValue(new Error('Not found'))

      const res = await app.request('/api/v1/notifications/missing/dismiss', {
        method: 'PATCH',
      })

      expect(res.status).toBe(404)
    })
  })

  describe('PATCH /api/v1/notifications/dismiss-all', () => {
    it('should return 200 and count', async () => {
      ;(notificationService.dismissAll as any).mockResolvedValue({ dismissed: 5 })

      const res = await app.request('/api/v1/notifications/dismiss-all', {
        method: 'PATCH',
      })

      expect(res.status).toBe(200)
      const body = await res.json()
      expect(body.data.dismissed).toBe(5)
    })
  })
})
