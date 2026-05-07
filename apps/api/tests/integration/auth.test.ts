import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest'
import app from '../../src/index'
import { signAccessToken } from '../../src/lib/jwt'
import { redis } from '../../src/lib/redis'

vi.mock('../../src/lib/redis', () => ({
  redis: {
    get: vi.fn(),
    set: vi.fn(),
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

describe('Auth Integration', () => {
  let bearerToken: string
  const userId = 'user-123'
  const userName = 'Test User'

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(redis.get).mockResolvedValue(null)
  })

  beforeAll(async () => {
    bearerToken = await signAccessToken(userId, userName)
  })

  it('should logout successfully and block further requests', async () => {
    // 1. Initial request works
    const res1 = await app.request('/api/v1/notifications', {
      headers: {
        Authorization: `Bearer ${bearerToken}`
      }
    })
    expect(res1.status).toBe(200)

    // 2. Logout
    const logoutRes = await app.request('/api/v1/auth/logout', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${bearerToken}`
      }
    })
    expect(logoutRes.status).toBe(200)
    const logoutData = await logoutRes.json()
    expect(logoutData.ok).toBe(true)

    // Mock redis.get to return '1' for the subsequent request to simulate blocklisting
    const { redis } = await import('../../src/lib/redis')
    ;(redis.get as any).mockResolvedValue('1')

    // 3. Subsequent request fails
    const res2 = await app.request('/api/v1/notifications', {
      headers: {
        Authorization: `Bearer ${bearerToken}`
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
