import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest'
import app from '../../src/index'
import { signAccessToken, isBlocklisted } from '../../src/lib/jwt'
import { redis } from '../../src/lib/redis'

vi.mock('../../src/lib/jwt', async () => {
  const actual = await vi.importActual('../../src/lib/jwt')
  return {
    ...actual as any,
    isBlocklisted: vi.fn().mockResolvedValue(false),
  }
})

vi.mock('../../src/lib/redis', () => ({
  redis: {
    get: vi.fn(),
    set: vi.fn(),
    del: vi.fn(),
  }
}))

vi.mock('../../src/middleware/rate-limit', () => ({
  rateLimitMiddleware: async (c: any, next: any) => await next(),
}))

vi.mock('../../src/lib/cloudinary', () => ({
  default: {
    utils: {
      api_sign_request: vi.fn(() => 'mock-signature')
    }
  }
}))

vi.mock('../../src/services/notification.service', () => ({
  notificationService: {
    listNotifications: vi.fn().mockResolvedValue({ items: [], total: 0 }),
  }
}))

// Mock auditService to avoid deep db mock complexity for inserts
vi.mock('../../src/services/audit.service', () => ({
  auditService: {
    createAuditEntry: vi.fn().mockResolvedValue([{ id: 'audit-1' }]),
  }
}))

// Mock db for auth middleware check
vi.mock('../../src/db', () => ({
  db: {
    select: vi.fn().mockReturnThis(),
    from: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    limit: vi.fn().mockResolvedValue([{ status: 'active' }]),
    insert: vi.fn().mockReturnThis(),
    values: vi.fn().mockReturnThis(),
    returning: vi.fn().mockResolvedValue([{ id: 'new-id' }]),
  },
}));

describe('Auth Integration', () => {
  let mockBearerToken: string
  const userId = 'user-123'
  const userName = 'Test User'

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(redis.get).mockResolvedValue('1')
    vi.mocked(isBlocklisted).mockResolvedValue(false)
  })

  beforeAll(async () => {
    mockBearerToken = await signAccessToken(userId, userName)
  })

  it('should logout successfully and block further requests', async () => {
    // 1. Initial request works
    const res1 = await app.request('/api/v1/notifications', {
      headers: {
        Authorization: `Bearer ${mockBearerToken}`
      }
    })
    expect(res1.status).toBe(200)

    // 2. Logout
    const logoutRes = await app.request('/api/v1/auth/logout', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${mockBearerToken}`
      }
    })
    expect(logoutRes.status).toBe(200)
    const logoutData = await logoutRes.json()
    expect(logoutData.ok).toBe(true)

    // Mock redis.get to return null for the subsequent request to simulate inactive session
    vi.mocked(redis.get).mockResolvedValue(null)

    // 3. Subsequent request fails
    const res2 = await app.request('/api/v1/notifications', {
      headers: {
        Authorization: `Bearer ${mockBearerToken}`
      }
    })
    expect(res2.status).toBe(401)
    const data2 = await res2.json()
    expect(data2.success).toBe(false)
  })

  it('should require auth for media signing', async () => {
    const res = await app.request('/api/v1/media/sign', {
      method: 'POST',
      body: JSON.stringify({ folder: 'test' })
    })
    expect(res.status).toBe(401)
  })

  it('should sign media upload when authenticated', async () => {
    const newToken = await signAccessToken(userId, userName)
    const res = await app.request('/api/v1/media/sign', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${newToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ folder: 'test-folder' })
    })
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.ok).toBe(true)
    expect(data.data.signature).toBeDefined()
    expect(data.data.folder).toBe('test-folder')
  })
})
