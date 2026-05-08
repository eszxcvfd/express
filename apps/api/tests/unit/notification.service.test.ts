import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NotificationService } from '../../src/services/notification.service'

const { mockDb } = vi.hoisted(() => ({
  mockDb: {
    query: {
      notifications: {
        findMany: vi.fn(),
      },
    },
    select: vi.fn(),
    update: vi.fn(),
    from: vi.fn(),
    where: vi.fn(),
  }
}))

vi.mock('../../src/db', () => ({
  db: mockDb,
}))

import { db } from '../../src/db'

describe('NotificationService', () => {
  let service: NotificationService

  beforeEach(() => {
    vi.clearAllMocks()
    service = new NotificationService()
  })

  describe('listNotifications', () => {
    it('should return paginated notifications', async () => {
      const mockItems = [{ id: '1', message: 'test' }]
      const mockCount = [{ value: 1 }]
      
      const mockChain = {
        from: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        orderBy: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        offset: vi.fn().mockImplementation((val) => {
          if (val === 0) return Promise.resolve(mockItems)
          return Promise.resolve(mockCount)
        }),
        // Handle cases where .where() is the last call (for count query)
        then: vi.fn().mockImplementation(function(onFulfilled) {
          return Promise.resolve(mockCount).then(onFulfilled)
        })
      }
      
      ;(db.select as any).mockReturnValue(mockChain)
      
      const query = db.query?.notifications
      if (query) {
        ;(query.findMany as any).mockResolvedValue(mockItems)
      }

      const result = await service.listNotifications('user-1')

      expect(result.items).toEqual(mockItems)
      expect(result.total).toBe(1)
    })
  })

  describe('dismissNotification', () => {
    it('should dismiss a notification', async () => {
      const mockNotification = { id: '1', dismissed: true }
      
      const returningMock = vi.fn().mockResolvedValue([mockNotification])
      ;(db.update as any).mockReturnValue({
        set: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        returning: returningMock,
      })

      const result = await service.dismissNotification('1', 'user-1')

      expect(result).toEqual(mockNotification)
    })

    it('should throw if not found', async () => {
      ;(db.update as any).mockReturnValue({
        set: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        returning: vi.fn().mockResolvedValue([]),
      })

      await expect(service.dismissNotification('1', 'user-1')).rejects.toThrow('Notification not found or access denied')
    })
  })

  describe('dismissAll', () => {
    it('should dismiss all notifications', async () => {
      const mockResult = [{ id: '1' }, { id: '2' }]
      
      const returningMock = vi.fn().mockResolvedValue(mockResult)
      ;(db.update as any).mockReturnValue({
        set: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        returning: returningMock,
      })

      const result = await service.dismissAll('user-1')

      expect(result.dismissed).toBe(2)
    })
  })
})
