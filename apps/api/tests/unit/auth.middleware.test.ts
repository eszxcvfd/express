import { describe, it, expect, vi, beforeEach } from 'vitest'
import { authMiddleware } from '../../src/middleware/auth'

// Mock dependencies
vi.mock('../../src/lib/jwt', () => ({
  verifyToken: vi.fn(),
  isBlocklisted: vi.fn(),
}))

import { verifyToken, isBlocklisted } from '../../src/lib/jwt'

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
    ;(verifyToken as any).mockResolvedValue({ jti: 'revoked-jti' })
    ;(isBlocklisted as any).mockResolvedValue(true)

    await authMiddleware(mockContext, mockNext)

    expect(mockContext.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: false }),
      401
    )
  })

  it('should call next() and set user if token is valid', async () => {
    const mockPayload = { sub: 'user-1', name: 'Test User', jti: 'valid-jti' }
    ;(mockContext.req.header as any).mockReturnValue('Bearer valid-token')
    ;(verifyToken as any).mockResolvedValue(mockPayload)
    ;(isBlocklisted as any).mockResolvedValue(false)

    await authMiddleware(mockContext, mockNext)

    expect(mockContext.set).toHaveBeenCalledWith('user', mockPayload)
    expect(mockNext).toHaveBeenCalled()
  })
})
