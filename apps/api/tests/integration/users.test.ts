import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { bootstrap } from '../../src/db'

vi.mock('../../src/middleware/auth', () => ({
  authMiddleware: async (c: any, next: any) => {
    const auth = c.req.header('Authorization') || ''
    const token = auth.replace('Bearer ', '')
    const role = token === 'admin-token' ? 'system_administrator' : token === 'hr-token' ? 'hr_manager' : 'warehouse_operator'
    const id = token === 'admin-token' ? 'admin-id' : token === 'hr-token' ? 'hr-id' : 'op-id'
    c.set('user', { id, username: id, fullName: id, role })
    await next()
  },
}))

vi.mock('../../src/services/user.service', () => ({
  userService: {
    listUsers: vi.fn(),
    createUser: vi.fn(),
    changeStatus: vi.fn(),
    changeRole: vi.fn(),
  },
}))

vi.mock('../../src/lib/redis', () => ({ redis: { del: vi.fn() } }))

import app from '../../src/index'
import { userService } from '../../src/services/user.service'
import { redis } from '../../src/lib/redis'

describe('Users Route Integration', () => {
  beforeAll(async () => {
    await bootstrap()
  })

  beforeEach(() => vi.clearAllMocks())

  it('should allow system_administrator to list users', async () => {
    vi.mocked(userService.listUsers).mockResolvedValue({ users: [], total: 0 })
    const res = await app.request('/api/v1/users', { headers: { Authorization: 'Bearer admin-token' } })
    expect(res.status).toBe(200)
  })

  it('should allow hr_manager to list users', async () => {
    vi.mocked(userService.listUsers).mockResolvedValue({ users: [], total: 0 })
    const res = await app.request('/api/v1/users', { headers: { Authorization: 'Bearer hr-token' } })
    expect(res.status).toBe(200)
  })

  it('should block warehouse_operator from listing users', async () => {
    const res = await app.request('/api/v1/users', { headers: { Authorization: 'Bearer op-token' } })
    expect(res.status).toBe(403)
  })

  it('should allow hr_manager to create user', async () => {
    vi.mocked(userService.createUser).mockResolvedValue({ id: 'u2' } as any)
    const res = await app.request('/api/v1/users', {
      method: 'POST', headers: { Authorization: 'Bearer hr-token', 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'newuser', password: 'password123', fullName: 'New User', employeeCode: 'EMP001', role: 'warehouse_operator', email: 'newuser@example.com' }),
    })
    expect(res.status).toBe(201)
  })

  it('should allow admin to lock a user and invalidate session', async () => {
    vi.mocked(userService.changeStatus).mockResolvedValue(undefined)
    const res = await app.request('/api/v1/users/user-to-lock/status', {
      method: 'PATCH', headers: { Authorization: 'Bearer admin-token', 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'locked' }),
    })
    expect(res.status).toBe(200)
    expect(redis.del).toHaveBeenCalledWith('session:active:user-to-lock')
  })

  it('should prevent self-locking', async () => {
    vi.mocked(userService.changeStatus).mockRejectedValue(new Error('Bạn không thể tự xóa tài khoản của chính mình'))
    const res = await app.request('/api/v1/users/admin-id/status', {
      method: 'PATCH', headers: { Authorization: 'Bearer admin-token', 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'locked' }),
    })
    expect(res.status).toBe(400)
  })

  it('should allow system_administrator to change user role and invalidate session', async () => {
    vi.mocked(userService.changeRole).mockResolvedValue(undefined)
    const res = await app.request('/api/v1/users/user-to-promote/role', {
      method: 'PATCH', headers: { Authorization: 'Bearer admin-token', 'Content-Type': 'application/json' }, body: JSON.stringify({ role: 'hr_manager' }),
    })
    expect(res.status).toBe(200)
    expect(redis.del).toHaveBeenCalledWith('session:active:user-to-promote')
  })

  it('should allow hr_manager to change roles', async () => {
    vi.mocked(userService.changeRole).mockResolvedValue(undefined)
    const res = await app.request('/api/v1/users/some-id/role', {
      method: 'PATCH', headers: { Authorization: 'Bearer hr-token', 'Content-Type': 'application/json' }, body: JSON.stringify({ role: 'system_administrator' }),
    })
    expect(res.status).toBe(200)
  })

  it('should return 422 for unknown role', async () => {
    const res = await app.request('/api/v1/users/some-id/role', {
      method: 'PATCH', headers: { Authorization: 'Bearer admin-token', 'Content-Type': 'application/json' }, body: JSON.stringify({ role: 'bad-role' }),
    })
    expect(res.status).toBe(422)
  })
})
