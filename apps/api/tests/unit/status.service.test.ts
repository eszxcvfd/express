import { describe, it, expect, vi, beforeEach } from 'vitest'
import { StatusService } from '../../src/services/status.service'

const { mockDb, mockRedis } = vi.hoisted(() => ({
  mockDb: {
    query: {
      documentStatuses: {
        findMany: vi.fn(),
      },
    },
  },
  mockRedis: {
    get: vi.fn(),
    set: vi.fn(),
  }
}))

vi.mock('../../src/db', () => ({
  db: mockDb,
}))

vi.mock('../../src/lib/redis', () => ({
  redis: mockRedis,
}))

import { db } from '../../src/db'
import { redis } from '../../src/lib/redis'

describe('StatusService', () => {
  let service: StatusService

  beforeEach(() => {
    vi.clearAllMocks()
    service = new StatusService()
  })

  it('listStatuses should return cached statuses if available', async () => {
    const mockStatuses = [{ id: '1', name: 'Active' }]
    ;(redis.get as any).mockResolvedValue(JSON.stringify(mockStatuses))

    const result = await service.listStatuses()

    expect(result).toEqual(mockStatuses)
    expect(redis.get).toHaveBeenCalled()
    expect(db.query.documentStatuses.findMany).not.toHaveBeenCalled()
  })

  it('listStatuses should return statuses from DB and cache them on miss', async () => {
    const mockStatuses = [{ id: '1', name: 'Active' }]
    ;(redis.get as any).mockResolvedValue(null)
    ;(db.query.documentStatuses.findMany as any).mockResolvedValue(mockStatuses)

    const result = await service.listStatuses()

    expect(db.query.documentStatuses.findMany).toHaveBeenCalled()
    expect(redis.set).toHaveBeenCalled()
  })

  it('listStatuses should handle redis failures gracefully', async () => {
    const mockStatuses = [{ id: '1', name: 'Active' }]
    ;(redis.get as any).mockRejectedValue(new Error('Redis error'))
    ;(db.query.documentStatuses.findMany as any).mockResolvedValue(mockStatuses)
    ;(redis.set as any).mockRejectedValue(new Error('Redis error'))

    const result = await service.listStatuses()

    expect(result).toEqual(mockStatuses)
    expect(db.query.documentStatuses.findMany).toHaveBeenCalled()
  })
})
