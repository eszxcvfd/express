import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock dependencies
vi.mock('../../src/middleware/rate-limit', () => ({
  rateLimitMiddleware: async (c: any, next: any) => await next(),
}))

vi.mock('../../src/middleware/auth', () => ({
  authMiddleware: async (c: any, next: any) => await next(),
}))

vi.mock('../../src/middleware/qstash-verify', () => ({
  qstashVerifyMiddleware: async (c: any, next: any) => {
    // Set mock payload
    try {
      c.set('qstashPayload', JSON.parse(c.req.header('X-Mock-Payload') || '{}'))
    } catch (e) {
      c.set('qstashPayload', {})
    }
    await next()
  },
}))

const { mockDb } = vi.hoisted(() => ({
  mockDb: {
    query: {
      qstashEvents: {
        findFirst: vi.fn(),
      },
    },
    insert: vi.fn().mockReturnValue({
      values: vi.fn().mockReturnThis(),
    }),
    update: vi.fn().mockReturnValue({
      set: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
    }),
  }
}))

vi.mock('../../src/db', () => ({
  db: mockDb,
}))

import app from '../../src/index'
import { db } from '../../src/db'

describe('Webhooks Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('POST /api/v1/webhooks/audit', () => {
    it('should return 200 and process record.created', async () => {
      const payload = {
        eventId: '550e8400-e29b-41d4-a716-446655440000',
        eventType: 'record.created',
        version: '1.0',
        timestamp: new Date().toISOString(),
        payload: { id: '550e8400-e29b-41d4-a716-446655440001', slug: 'test' },
      }
      ;(db.query.qstashEvents.findFirst as any).mockResolvedValue(null)

      const res = await app.request('/api/v1/webhooks/audit', {
        method: 'POST',
        headers: {
          'Upstash-Message-Id': 'msg-1',
          'X-Mock-Payload': JSON.stringify(payload),
        },
      })

      expect(res.status).toBe(200)
      expect(db.insert).toHaveBeenCalledTimes(2) // audit_entries + qstash_events
    })

    it('should return 200 and skip if already processed', async () => {
      ;(db.query.qstashEvents.findFirst as any).mockResolvedValue({ status: 'processed' })

      const res = await app.request('/api/v1/webhooks/audit', {
        method: 'POST',
        headers: {
          'Upstash-Message-Id': 'msg-1',
          'X-Mock-Payload': '{}',
        },
      })

      expect(res.status).toBe(200)
      const body = await res.json()
      expect(body.message).toBe('Already processed')
      expect(db.insert).not.toHaveBeenCalled()
    })
  })

  describe('POST /api/v1/webhooks/notification', () => {
    it('should return 200 and process notification', async () => {
      const payload = {
        eventId: '550e8400-e29b-41d4-a716-446655440000',
        eventType: 'notification.dispatch',
        version: '1.0',
        timestamp: new Date().toISOString(),
        payload: {
          title: 'Test',
          message: 'Hello',
          severity: 'info',
        },
      }
      ;(db.query.qstashEvents.findFirst as any).mockResolvedValue(null)

      const res = await app.request('/api/v1/webhooks/notification', {
        method: 'POST',
        headers: {
          'Upstash-Message-Id': 'msg-2',
          'X-Mock-Payload': JSON.stringify(payload),
        },
      })

      expect(res.status).toBe(200)
      expect(db.insert).toHaveBeenCalledTimes(2) // notifications + qstash_events
    })
  })
})
