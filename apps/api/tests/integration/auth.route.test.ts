import { describe, it, expect, vi, beforeEach } from 'vitest';
import app from '../../src/index';
import { redis } from '../../src/lib/redis';
import { userService } from '../../src/services/user.service';
import { verifyToken, signAccessToken } from '../../src/lib/jwt';

// Mock dependencies
vi.mock('../../src/lib/redis', () => ({
  redis: {
    get: vi.fn(),
    set: vi.fn(),
    del: vi.fn(),
  },
}));

vi.mock('../../src/services/user.service', () => ({
  userService: {
    findByUsername: vi.fn(),
    verifyPassword: vi.fn(),
    findById: vi.fn(),
  },
}));

vi.mock('../../src/lib/jwt', () => ({
  verifyToken: vi.fn(),
  signAccessToken: vi.fn(),
  isBlocklisted: vi.fn().mockResolvedValue(false),
  addToBlocklist: vi.fn(),
}));

// Mock db for auth middleware check
vi.mock('../../src/db', () => ({
  db: {
    select: vi.fn().mockReturnThis(),
    from: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    limit: vi.fn().mockResolvedValue([{ status: 'active' }]),
    insert: vi.fn().mockReturnThis(),
    values: vi.fn().mockReturnThis(),
    returning: vi.fn().mockResolvedValue([{ id: 'mock-id' }]),
    query: {
      users: {
        findFirst: vi.fn(),
      },
      auditEntries: {
        findMany: vi.fn(),
      }
    }
  },
}));

describe('Auth Route Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const mockUser = {
    id: 'user-1',
    username: 'testuser',
    passwordHash: 'hashed-password',
    fullName: 'Test User',
    role: 'staff',
    status: 'active',
  };

  describe('POST /api/v1/auth/login', () => {
    it('should login successfully with valid credentials', async () => {
      vi.mocked(userService.findByUsername).mockResolvedValue(mockUser);
      vi.mocked(userService.verifyPassword).mockResolvedValue(true);
      vi.mocked(signAccessToken).mockResolvedValue('mock-jwt');

      const res = await app.request('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'testuser', password: 'password123' }),
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.ok).toBe(true);
      expect(body.data.token).toBe('mock-jwt');
      expect(body.data.user.username).toBe('testuser');
      expect(redis.set).toHaveBeenCalledWith(expect.stringContaining('session:active:'), '1', { ex: 3600 });
    });

    it('should return 401 for invalid credentials', async () => {
      vi.mocked(userService.findByUsername).mockResolvedValue(null);

      const res = await app.request('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'wrong', password: 'password123' }),
      });

      expect(res.status).toBe(401);
      const body = await res.json();
      expect(body.ok).toBe(false);
      expect(body.error.code).toBe('INVALID_CREDENTIALS');
    });

    it('should return 401 for locked user', async () => {
      vi.mocked(userService.findByUsername).mockResolvedValue({ ...mockUser, status: 'locked' });

      const res = await app.request('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'testuser', password: 'password123' }),
      });

      expect(res.status).toBe(401);
      const body = await res.json();
      expect(body.error.code).toBe('ACCOUNT_LOCKED');
    });

    it('should ignore remember_me field (FR-003)', async () => {
      vi.mocked(userService.findByUsername).mockResolvedValue(mockUser);
      vi.mocked(userService.verifyPassword).mockResolvedValue(true);
      vi.mocked(signAccessToken).mockResolvedValue('mock-jwt');

      const res = await app.request('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          username: 'testuser', 
          password: 'password123',
          remember_me: true 
        }),
      });

      expect(res.status).toBe(200);
      // Verify no long-lived token logic was applied (sliding session ex is still 3600)
      expect(redis.set).toHaveBeenCalledWith(expect.any(String), '1', { ex: 3600 });
    });
  });

  describe('POST /api/v1/auth/logout', () => {
    it('should invalidate session and blocklist token', async () => {
      const mockPayload = { sub: 'user-1', jti: 'jti-123', exp: Math.floor(Date.now() / 1000) + 3600 };
      vi.mocked(verifyToken).mockResolvedValue(mockPayload as any);
      vi.mocked(redis.get).mockResolvedValue('1');

      const res = await app.request('/api/v1/auth/logout', {
        method: 'POST',
        headers: { Authorization: 'Bearer mock-token' },
      });

      expect(res.status).toBe(200);
      expect(redis.del).toHaveBeenCalledWith('session:active:user-1');
      // Import and check addToBlocklist
      const { addToBlocklist } = await import('../../src/lib/jwt');
      expect(addToBlocklist).toHaveBeenCalledWith('jti-123', expect.any(Number));
    });
  });

  describe('GET /api/v1/auth/me', () => {
    it('should return current user info', async () => {
      const mockPayload = { sub: 'user-1', jti: 'jti-123' };
      vi.mocked(verifyToken).mockResolvedValue(mockPayload as any);
      vi.mocked(redis.get).mockResolvedValue('1');
      vi.mocked(userService.findById).mockResolvedValue(mockUser);

      const res = await app.request('/api/v1/auth/me', {
        headers: { Authorization: 'Bearer mock-token' },
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.ok).toBe(true);
      expect(body.data.user.id).toBe('user-1');
      expect(body.data.user.passwordHash).toBeUndefined();
    });
  });
});
