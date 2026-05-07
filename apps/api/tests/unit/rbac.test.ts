import { describe, it, expect, vi, beforeEach } from 'vitest';
import { requirePermission } from '../../src/middleware/rbac';
import { db } from '../../src/db';

// Mock db
vi.mock('../../src/db', () => ({
  db: {
    insert: vi.fn().mockReturnValue({
      values: vi.fn().mockReturnThis(),
    }),
  },
}));

describe('RBAC Middleware', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should allow access for system_administrator with wildcard', async () => {
    const middleware = requirePermission('any:permission');
    const next = vi.fn();
    const c = {
      get: vi.fn().mockReturnValue({ role: 'system_administrator', id: '123', fullName: 'Admin' }),
      json: vi.fn()
    } as any;

    await middleware(c, next);
    expect(next).toHaveBeenCalled();
  });

  it('should allow access for role with specific permission', async () => {
    const middleware = requirePermission('users:create');
    const next = vi.fn();
    const c = {
      get: vi.fn().mockReturnValue({ role: 'hr_manager', id: '123', fullName: 'HR' }),
      json: vi.fn()
    } as any;

    await middleware(c, next);
    expect(next).toHaveBeenCalled();
  });

  it('should allow access for role with module wildcard', async () => {
    const middleware = requirePermission('inventory:list');
    const next = vi.fn();
    const c = {
      get: vi.fn().mockReturnValue({ role: 'warehouse_operations_manager', id: '123', fullName: 'Ops' }),
      json: vi.fn()
    } as any;

    await middleware(c, next);
    expect(next).toHaveBeenCalled();
  });

  it('should block access for role without permission and log to audit', async () => {
    const middleware = requirePermission('users:create');
    const next = vi.fn();
    const c = {
      get: vi.fn().mockReturnValue({ role: 'warehouse_operator', id: '456', fullName: 'Op' }),
      json: vi.fn().mockImplementation((body, status) => ({ body, status }))
    } as any;

    await middleware(c, next);
    expect(next).not.toHaveBeenCalled();
    expect(c.json).toHaveBeenCalledWith(expect.objectContaining({
      ok: false,
      error: expect.objectContaining({
        code: 'FORBIDDEN',
        message: 'Bạn không có quyền truy cập chức năng này'
      })
    }), 403);

    expect(db.insert).toHaveBeenCalled();
  });

  it('should return 401 if user is not in context', async () => {
    const middleware = requirePermission('any:permission');
    const next = vi.fn();
    const c = {
      get: vi.fn().mockReturnValue(null),
      json: vi.fn().mockImplementation((body, status) => ({ body, status }))
    } as any;

    await middleware(c, next);
    expect(next).not.toHaveBeenCalled();
    expect(c.json).toHaveBeenCalledWith(expect.objectContaining({
      ok: false,
      error: expect.objectContaining({
        code: 'UNAUTHORIZED'
      })
    }), 401);
  });
});

