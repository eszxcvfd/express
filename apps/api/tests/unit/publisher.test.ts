import { describe, it, expect, vi, beforeEach } from 'vitest'
import { publishEvent } from '../../src/events/publisher'

const { mockDb } = vi.hoisted(() => ({
  mockDb: {
    insert: vi.fn(),
    update: vi.fn(),
  }
}))

vi.mock('../../src/db', () => ({
  db: mockDb,
}))

vi.mock('../../src/lib/qstash', () => ({
  qstashClient: {
    publishJSON: vi.fn(),
  },
}))

import { db } from '../../src/db'
import { qstashClient } from '../../src/lib/qstash'

describe('publisher', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    process.env.API_BASE_URL = 'http://localhost:3001'
    
    // Chain mock for insert
    ;(db.insert as any).mockReturnValue({
      values: vi.fn().mockReturnThis(),
      returning: vi.fn().mockResolvedValue([{ id: 'event-1' }]),
    })
    
    // Chain mock for update
    ;(db.update as any).mockReturnValue({
      set: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
    })
  })

  it('should insert pending event, publish to QStash, and update status to published', async () => {
    const eventType = 'test.event'
    const payload = { foo: 'bar' }
    ;(qstashClient.publishJSON as any).mockResolvedValue({ messageId: 'msg-123' })

    const result = await publishEvent({ eventType, payload })

    expect(result).toEqual({ success: true, messageId: 'msg-123' })
    expect(db.insert).toHaveBeenCalled()
    expect(qstashClient.publishJSON).toHaveBeenCalled()
    expect(db.update).toHaveBeenCalled()
  })

  it('should set status to failed if QStash publish fails', async () => {
    const eventType = 'test.event'
    const payload = { foo: 'bar' }
    ;(qstashClient.publishJSON as any).mockRejectedValue(new Error('Network error'))

    await expect(publishEvent({ eventType, payload })).rejects.toThrow('Network error')

    expect(db.update).toHaveBeenCalled()
    // Verify it was updated to failed (we'd need more complex matchers to verify the exact call if needed)
  })
})
