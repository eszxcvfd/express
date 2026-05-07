import { describe, it, expect, vi, beforeEach } from 'vitest'

// Use vi.hoisted for variables used in vi.mock
const { mockReceiver } = vi.hoisted(() => ({
  mockReceiver: {
    verify: vi.fn(),
  }
}))

vi.mock('@upstash/qstash', () => ({
  Receiver: vi.fn().mockImplementation(() => mockReceiver),
}))

import { qstashVerifyMiddleware } from '../../src/middleware/qstash-verify'

describe('qstashVerifyMiddleware', () => {
  let mockContext: any
  let mockNext: any

  beforeEach(() => {
    vi.clearAllMocks()
    
    // Set required env vars
    process.env.QSTASH_CURRENT_SIGNING_KEY = 'key1'
    process.env.QSTASH_NEXT_SIGNING_KEY = 'key2'

    mockContext = {
      req: {
        header: vi.fn(),
        raw: {
          clone: vi.fn().mockReturnValue({
            text: vi.fn().mockResolvedValue('{"foo":"bar"}'),
          }),
        },
      },
      json: vi.fn().mockReturnValue({}),
      set: vi.fn(),
    }
    mockNext = vi.fn()
  })

  it('should return 401 if signature is missing', async () => {
    ;(mockContext.req.header as any).mockReturnValue(undefined)

    await qstashVerifyMiddleware(mockContext, mockNext)

    expect(mockContext.json).toHaveBeenCalledWith(
      expect.objectContaining({
        ok: false,
        error: expect.objectContaining({ code: 'UNAUTHORIZED' }),
      }),
      401
    )
    expect(mockNext).not.toHaveBeenCalled()
  })

  it('should return 401 if signature is invalid', async () => {
    ;(mockContext.req.header as any).mockReturnValue('invalid-sig')
    mockReceiver.verify.mockResolvedValue(false)

    await qstashVerifyMiddleware(mockContext, mockNext)

    expect(mockContext.json).toHaveBeenCalledWith(
      expect.objectContaining({
        ok: false,
        error: expect.objectContaining({ code: 'UNAUTHORIZED' }),
      }),
      401
    )
  })

  it('should call next() and set payload if signature is valid', async () => {
    ;(mockContext.req.header as any).mockReturnValue('valid-sig')
    mockReceiver.verify.mockResolvedValue(true)

    await qstashVerifyMiddleware(mockContext, mockNext)

    expect(mockContext.set).toHaveBeenCalledWith('qstashPayload', { foo: 'bar' })
    expect(mockNext).toHaveBeenCalled()
  })
})
