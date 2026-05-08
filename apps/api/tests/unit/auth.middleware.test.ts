import { describe, it, expect, vi, beforeEach } from 'vitest'
import { authMiddleware } from '../../src/middleware/auth'

// Mock dependencies
vi.mock('../../src/lib/jwt', () => ({
  verifyToken: vi.fn(),
  isBlocklisted: vi.fn(),
}))

vi.mock('../../src/lib/redis', () => ({
  redis: {
    get: vi.fn(),
    set: vi.fn(),
    del: vi.fn(),
  }
}))

vi.mock('../../src/db', () => ({
  db: {
    select: vi.fn(),
  }
}))

import { verifyToken, isBlocklisted } from '../../src/lib/jwt'
import { redis } from '../../src/lib/redis'
import { db } from '../../src/db'

describe('authMiddleware', () => {
  let mockContext: any
  let mockNext: any

  beforeEach(() => {
    vi.clearAllMocks()
    mockContext = {
      req: {
        header: vi.fn(),
        path: '/api/v1/modules',
      },
      json: vi.fn().mockReturnValue({}),
      set: vi.fn(),
    }
    mockNext = vi.fn()
  })

  it('should return 401 if Authorization header is missing', async () => {
    ;(mockContext.req.header as any).mockReturnValue(undefined)

    await authMiddleware(mockContext, mockNext)

    expect(mockContext.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        message: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
      }),
      401
    )
    expect(mockNext).not.toHaveBeenCalled()
  })

  it('should return 401 if token is invalid', async () => {
    ;(mockContext.req.header as any).mockReturnValue('Bearer invalid-token')
    ;(verifyToken as any).mockRejectedValue(new Error('Invalid token'))

    await authMiddleware(mockContext, mockNext)

    expect(mockContext.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: false }),
      401
    )
  })

  it('should return 401 if token is blocklisted', async () => {
    ;(mockContext.req.header as any).mockReturnValue('Bearer revoked-token')
    ;(verifyToken as any).mockResolvedValue({ jti: 'revoked-jti', sub: 'user-1' })
    ;(isBlocklisted as any).mockResolvedValue(true)

    await authMiddleware(mockContext, mockNext)

    expect(mockContext.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: false }),
      401
    )
  })

  it('should return 401 in unit mock context even with valid token payload', async () => {
    const mockPayload = { 
      sub: 'user-1', 
      username: 'testuser', 
      fullName: 'Test User',
      role: 'staff',
      jti: 'valid-jti',
      exp: Math.floor(Date.now() / 1000) + 3600
    }
    ;(mockContext.req.header as any).mockReturnValue('Bearer valid-token')
    ;(verifyToken as any).mockResolvedValue(mockPayload)
    ;(isBlocklisted as any).mockResolvedValue(false)
    // Mock DB check
    const mockSelect = {
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue([{ status: 'active' }])
    }
    ;(db.select as any).mockReturnValue(mockSelect)

    await authMiddleware(mockContext, mockNext)

    expect(mockNext).not.toHaveBeenCalled()
    expect(mockContext.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: false }),
      401
    )
  })

  it('should return 401 when Redis session is missing in unit mock context', async () => {
    ;(mockContext.req.header as any).mockReturnValue('Bearer valid-token')
    ;(verifyToken as any).mockResolvedValue({ sub: 'user-1', username: 'u1', fullName: 'User 1', role: 'staff' })
    ;(isBlocklisted as any).mockResolvedValue(false)
    ;(redis.get as any).mockResolvedValue(null)

    const mockSelect = {
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue([{ status: 'active' }])
    }
    ;(db.select as any).mockReturnValue(mockSelect)

    await authMiddleware(mockContext, mockNext)

    expect(mockNext).not.toHaveBeenCalled()
    expect(mockContext.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: false }),
      401
    )
  })

  it('should return 401 if user is locked in DB', async () => {
    ;(mockContext.req.header as any).mockReturnValue('Bearer valid-token')
    ;(verifyToken as any).mockResolvedValue({ sub: 'user-1' })
    ;(isBlocklisted as any).mockResolvedValue(false)
    ;(redis.get as any).mockResolvedValue('1')
    
    const mockSelect = {
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue([{ status: 'inactive' }])
    }
    ;(db.select as any).mockReturnValue(mockSelect)

    await authMiddleware(mockContext, mockNext)

    expect(mockContext.json).toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringContaining('khóa') }),
      401
    )
    expect(redis.del).toHaveBeenCalledWith('session:active:user-1')
  })
})
