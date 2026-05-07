import { describe, it, expect, vi, beforeEach } from 'vitest';
import { authMiddleware } from '../../src/middleware/auth';
import { redis } from '../../src/lib/redis';
import { db } from '../../src/db';
import { verifyToken } from '../../src/lib/jwt';

// Mock redis
vi.mock('../../src/lib/redis', () => ({
  redis: {
    get: vi.fn(),
    set: vi.fn(),
    del: vi.fn(),
  },
}));

// Mock drizzle-orm
vi.mock('drizzle-orm', () => ({
  eq: vi.fn(),
}));

// Mock schema
vi.mock('../../src/db/schema', () => ({
  users: {
    id: 'id',
    status: 'status',
  },
}));

// Mock db
vi.mock('../../src/db', () => ({
  db: {
    select: vi.fn().mockReturnThis(),
    from: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    limit: vi.fn().mockImplementation(() => [{ status: 'active' }]),
  },
}));

// Mock verifyToken
vi.mock('../../src/lib/jwt', () => ({
  verifyToken: vi.fn(),
  isBlocklisted: vi.fn().mockResolvedValue(false),
}));

describe('Auth Middleware', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should allow access for valid token and active session', async () => {
    const next = vi.fn();
    const c = {
      req: {
        header: vi.fn().mockReturnValue('Bearer valid-token'),
      },
      json: vi.fn(),
      set: vi.fn(),
    } as any;

    const payload = { sub: 'user-123', jti: 'jti-123', role: 'operator', name: 'John Doe', username: 'john', fullName: 'John Doe' };
    vi.mocked(verifyToken).mockResolvedValue(payload as any);
    vi.mocked(redis.get).mockResolvedValue('1');
    vi.mocked(db.limit).mockResolvedValue([{ status: 'active' }] as any);

    await authMiddleware(c, next);

    expect(next).toHaveBeenCalled();
    expect(c.set).toHaveBeenCalledWith('user', expect.objectContaining({ id: 'user-123', role: 'operator' }));
    expect(redis.set).toHaveBeenCalledWith('session:active:user-123', '1', { ex: 3600 });
  });

  it('should return 401 if session is expired in Redis', async () => {
    const next = vi.fn();
    const c = {
      req: {
        header: vi.fn().mockReturnValue('Bearer valid-token'),
      },
      json: vi.fn().mockImplementation((body) => body),
      set: vi.fn(),
    } as any;

    const payload = { sub: 'user-123', jti: 'jti-123' };
    vi.mocked(verifyToken).mockResolvedValue(payload as any);
    vi.mocked(redis.get).mockResolvedValue(null);

    await authMiddleware(c, next);

    expect(next).not.toHaveBeenCalled();
    expect(c.json).toHaveBeenCalledWith(expect.objectContaining({
      success: false,
      message: expect.stringContaining('hết hạn')
    }), 401);
  });

  it('should return 401 if account is locked in DB', async () => {
    const next = vi.fn();
    const c = {
      req: {
        header: vi.fn().mockReturnValue('Bearer valid-token'),
      },
      json: vi.fn().mockImplementation((body) => body),
      set: vi.fn(),
    } as any;

    const payload = { 
      sub: 'user-123', 
      jti: 'jti-123',
      username: 'locked-user',
      fullName: 'Locked User',
      role: 'operator'
    };
    vi.mocked(verifyToken).mockResolvedValue(payload as any);
    vi.mocked(redis.get).mockResolvedValue('1');
    vi.mocked(db.limit).mockResolvedValue([{ status: 'locked' }] as any);

    await authMiddleware(c, next);

    expect(next).not.toHaveBeenCalled();
    expect(c.json).toHaveBeenCalledWith(expect.objectContaining({
      success: false,
      message: expect.stringContaining('đã bị khóa')
    }), 401);
  });
});
