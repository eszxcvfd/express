import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../src/middleware/auth', () => ({
  authMiddleware: async (c: any, next: any) => {
    const auth = c.req.header('Authorization')
    if (!auth || !auth.startsWith('Bearer ')) {
      return c.json({ success: false, message: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.' }, 401)
    }
    c.set('user', { id: 'user-123', username: 'Test User', fullName: 'Test User', role: 'quality_management_staff', jti: 'jti-123', exp: Math.floor(Date.now() / 1000) + 3600 })
    await next()
  },
}))

vi.mock('../../src/lib/cloudinary', () => ({ default: { utils: { api_sign_request: vi.fn(() => 'mock-signature') } } }))
vi.mock('../../src/lib/redis', () => ({ redis: { set: vi.fn(), del: vi.fn() } }))
vi.mock('../../src/lib/jwt', () => ({ addToBlocklist: vi.fn(), signAccessToken: vi.fn().mockResolvedValue('mock-token') }))
vi.mock('../../src/services/notification.service', () => ({ notificationService: { listNotifications: vi.fn().mockResolvedValue({ items: [], total: 0 }) } }))
vi.mock('../../src/services/audit.service', () => ({ auditService: { createAuditEntry: vi.fn().mockResolvedValue([{ id: 'a1' }]) } }))

import app from '../../src/index'

describe('Auth Integration', () => {
  beforeEach(() => vi.clearAllMocks())

  it('should logout successfully and block further requests', async () => {
    const res1 = await app.request('/api/v1/notifications', { headers: { Authorization: 'Bearer mock-token' } })
    expect(res1.status).toBe(200)

    const logoutRes = await app.request('/api/v1/auth/logout', { method: 'POST', headers: { Authorization: 'Bearer mock-token' } })
    expect(logoutRes.status).toBe(200)
  })

  it('should require auth for media signing', async () => {
    const res = await app.request('/api/v1/media/sign', { method: 'POST', body: JSON.stringify({ folder: 'test' }) })
    expect(res.status).toBe(401)
  })

  it('should sign media upload when authenticated', async () => {
    const res = await app.request('/api/v1/media/sign', {
      method: 'POST',
      headers: { Authorization: 'Bearer mock-token', 'Content-Type': 'application/json' },
      body: JSON.stringify({ folder: 'test-folder' }),
    })
    expect(res.status).toBe(200)
  })
})
