import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../src/middleware/auth', () => ({
  authMiddleware: async (c: any, next: any) => {
    c.set('user', { id: 'user-1', jti: 'jti-123', exp: Math.floor(Date.now() / 1000) + 3600, fullName: 'Test User', role: 'staff' })
    await next()
  },
}))

vi.mock('../../src/services/user.service', () => ({
  userService: {
    findByUsername: vi.fn(),
    verifyPassword: vi.fn(),
    findById: vi.fn(),
  },
}))

vi.mock('../../src/lib/jwt', () => ({
  signAccessToken: vi.fn(),
  addToBlocklist: vi.fn(),
}))

vi.mock('../../src/lib/redis', () => ({ redis: { set: vi.fn(), del: vi.fn() } }))
vi.mock('../../src/services/audit.service', () => ({ auditService: { createAuditEntry: vi.fn().mockResolvedValue([{ id: 'a1' }]) } }))

import app from '../../src/index'
import { userService } from '../../src/services/user.service'
import { signAccessToken, addToBlocklist } from '../../src/lib/jwt'
import { redis } from '../../src/lib/redis'

describe('Auth Route Integration', () => {
  beforeEach(() => vi.clearAllMocks())

  it('should login successfully with valid credentials', async () => {
    vi.mocked(userService.findByUsername).mockResolvedValue({ id: 'user-1', username: 'testuser', passwordHash: 'hashed-password', fullName: 'Test User', role: 'staff', status: 'active' } as any)
    vi.mocked(userService.verifyPassword).mockResolvedValue(true)
    vi.mocked(signAccessToken).mockResolvedValue('mock-jwt' as any)

    const res = await app.request('/api/v1/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'testuser', password: 'password123' }) })
    expect(res.status).toBe(200)
    expect(redis.set).toHaveBeenCalled()
  })

  it('should return 401 for invalid credentials', async () => {
    vi.mocked(userService.findByUsername).mockResolvedValue(null)
    const res = await app.request('/api/v1/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'wrong', password: 'password123' }) })
    expect(res.status).toBe(401)
  })

  it('should return 401 for locked user', async () => {
    vi.mocked(userService.findByUsername).mockResolvedValue({ id: 'user-1', username: 'testuser', passwordHash: 'hashed-password', fullName: 'Test User', role: 'staff', status: 'locked' } as any)
    const res = await app.request('/api/v1/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'testuser', password: 'password123' }) })
    expect(res.status).toBe(401)
  })

  it('should ignore remember_me field', async () => {
    vi.mocked(userService.findByUsername).mockResolvedValue({ id: 'user-1', username: 'testuser', passwordHash: 'hashed-password', fullName: 'Test User', role: 'staff', status: 'active' } as any)
    vi.mocked(userService.verifyPassword).mockResolvedValue(true)
    vi.mocked(signAccessToken).mockResolvedValue('mock-jwt' as any)
    const res = await app.request('/api/v1/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'testuser', password: 'password123', remember_me: true }) })
    expect(res.status).toBe(200)
  })

  it('should invalidate session on logout', async () => {
    const res = await app.request('/api/v1/auth/logout', { method: 'POST', headers: { Authorization: 'Bearer mock-token' } })
    expect(res.status).toBe(200)
    expect(addToBlocklist).toHaveBeenCalled()
    expect(redis.del).toHaveBeenCalledWith('session:active:user-1')
  })

  it('should return current user info on /me', async () => {
    vi.mocked(userService.findById).mockResolvedValue({ id: 'user-1', username: 'testuser', passwordHash: 'hashed-password', fullName: 'Test User', role: 'staff', status: 'active' } as any)
    const res = await app.request('/api/v1/auth/me', { headers: { Authorization: 'Bearer mock-token' } })
    expect(res.status).toBe(200)
  })
})
