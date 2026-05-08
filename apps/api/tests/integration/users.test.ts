import { describe, it, expect, vi, beforeEach } from 'vitest';
import app from '../../src/index';
import { redis } from '../../src/lib/redis';
import { userService } from '../../src/services/user.service';
import { verifyToken } from '../../src/lib/jwt';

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
    listUsers: vi.fn(),
    createUser: vi.fn(),
    findById: vi.fn(),
    updateUser: vi.fn(),
    changeStatus: vi.fn(),
    changeRole: vi.fn(),
  },
}));

vi.mock('../../src/lib/jwt', () => ({
  verifyToken: vi.fn(),
  isBlocklisted: vi.fn().mockResolvedValue(false),
}));

// Mock db for auth middleware check
vi.mock('../../src/db', () => ({
  db: {
    select: vi.fn().mockReturnThis(),
    from: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    limit: vi.fn().mockResolvedValue([{ status: 'active' }]),
    query: {
      users: {
        findFirst: vi.fn().mockResolvedValue({ status: 'active', id: 'admin-id', role: 'system_administrator' }),
      }
    }
  },
}));

describe('Users Route Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const mockToken = 'valid-token';
  const adminPayload = { sub: 'admin-id', role: 'system_administrator', username: 'admin', fullName: 'Admin' };
  const hrPayload = { sub: 'hr-id', role: 'hr_manager', username: 'hr', fullName: 'HR' };
  const opPayload = { sub: 'op-id', role: 'warehouse_operator', username: 'op', fullName: 'Operator' };

  describe('GET /api/v1/users', () => {
    it('should allow system_administrator to list users', async () => {
      vi.mocked(verifyToken).mockResolvedValue(adminPayload as any);
      vi.mocked(redis.get).mockResolvedValue('1');
      vi.mocked(userService.listUsers).mockResolvedValue({ users: [], total: 0 });

      const res = await app.request('/api/v1/users', {
        headers: { Authorization: `Bearer ${mockToken}` },
      });

      expect(res.status).toBe(200);
      expect(userService.listUsers).toHaveBeenCalled();
    });

    it('should allow hr_manager to list users', async () => {
      vi.mocked(verifyToken).mockResolvedValue(hrPayload as any);
      vi.mocked(redis.get).mockResolvedValue('1');
      vi.mocked(userService.listUsers).mockResolvedValue({ users: [], total: 0 });

      const res = await app.request('/api/v1/users', {
        headers: { Authorization: `Bearer ${mockToken}` },
      });

      expect(res.status).toBe(200);
    });

    it('should block warehouse_operator from listing users', async () => {
      vi.mocked(verifyToken).mockResolvedValue(opPayload as any);
      vi.mocked(redis.get).mockResolvedValue('1');

      const res = await app.request('/api/v1/users', {
        headers: { Authorization: `Bearer ${mockToken}` },
      });

      expect(res.status).toBe(403);
    });
  });

  describe('POST /api/v1/users', () => {
    const newUser = {
      username: 'newuser',
      password: 'password123',
      fullName: 'New User',
      employeeCode: 'EMP001',
      role: 'warehouse_operator',
      email: 'newuser@example.com'
    };

    it('should allow hr_manager to create user', async () => {
      vi.mocked(verifyToken).mockResolvedValue(hrPayload as any);
      vi.mocked(redis.get).mockResolvedValue('1');
      vi.mocked(userService.createUser).mockResolvedValue({ id: 'new-id', ...newUser });

      const res = await app.request('/api/v1/users', {
        method: 'POST',
        headers: { 
          Authorization: `Bearer ${mockToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(newUser),
      });

      expect(res.status).toBe(201);
      expect(userService.createUser).toHaveBeenCalledWith(expect.objectContaining({ username: 'newuser' }));
    });
  });

  describe('PATCH /api/v1/users/:id/status', () => {
    it('should allow admin to lock a user and invalidate session', async () => {
      vi.mocked(verifyToken).mockResolvedValue(adminPayload as any);
      vi.mocked(redis.get).mockResolvedValue('1');
      vi.mocked(userService.changeStatus).mockResolvedValue(undefined);

      const targetUserId = 'user-to-lock';
      const res = await app.request(`/api/v1/users/${targetUserId}/status`, {
        method: 'PATCH',
        headers: { 
          Authorization: `Bearer ${mockToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ status: 'locked' }),
      });

      expect(res.status).toBe(200);
      expect(userService.changeStatus).toHaveBeenCalledWith(targetUserId, 'locked', adminPayload.sub);
      expect(redis.del).toHaveBeenCalledWith(`session:active:${targetUserId}`);
    });

    it('should prevent self-locking', async () => {
      vi.mocked(verifyToken).mockResolvedValue(adminPayload as any);
      vi.mocked(redis.get).mockResolvedValue('1');
      
      // The service should handle the error, but the route might also check
      vi.mocked(userService.changeStatus).mockRejectedValue(new Error('Bạn không thể tự xóa tài khoản của chính mình'));

      const res = await app.request(`/api/v1/users/${adminPayload.sub}/status`, {
        method: 'PATCH',
        headers: { 
          Authorization: `Bearer ${mockToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ status: 'locked' }),
      });

      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.error.message).toContain('không thể tự');
    });
  });

  describe('PATCH /api/v1/users/:id/role', () => {
    it('should allow system_administrator to change user role and invalidate session', async () => {
      vi.mocked(verifyToken).mockResolvedValue(adminPayload as any);
      vi.mocked(redis.get).mockResolvedValue('1');
      vi.mocked(userService.changeRole).mockResolvedValue(undefined);

      const targetUserId = 'user-to-promote';
      const res = await app.request(`/api/v1/users/${targetUserId}/role`, {
        method: 'PATCH',
        headers: { 
          Authorization: `Bearer ${mockToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ role: 'hr_manager' }),
      });

      expect(res.status).toBe(200);
      expect(userService.changeRole).toHaveBeenCalledWith(targetUserId, 'hr_manager', adminPayload.sub);
      expect(redis.del).toHaveBeenCalledWith(`session:active:${targetUserId}`);
    });

    it('should block non-system_administrator from changing roles', async () => {
      vi.mocked(verifyToken).mockResolvedValue(hrPayload as any);
      vi.mocked(redis.get).mockResolvedValue('1');

      const res = await app.request(`/api/v1/users/some-id/role`, {
        method: 'PATCH',
        headers: { 
          Authorization: `Bearer ${mockToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ role: 'system_administrator' }),
      });

      expect(res.status).toBe(403);
    });

    it('should return 401 for subsequent requests if session was invalidated', async () => {
      vi.mocked(verifyToken).mockResolvedValue(adminPayload as any);
      // Simulate session missing in Redis
      vi.mocked(redis.get).mockResolvedValue(null);

      const res = await app.request('/api/v1/users', {
        headers: { Authorization: `Bearer ${mockToken}` },
      });

      expect(res.status).toBe(401);
      const body = await res.json();
      expect(body.message).toContain('Phiên làm việc đã hết hạn');
    });
  });
});
