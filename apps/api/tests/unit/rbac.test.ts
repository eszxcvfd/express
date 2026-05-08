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

  it('should allow quality_management_staff to create and submit import plans', async () => {
    const next = vi.fn();
    const c = {
      get: vi.fn().mockReturnValue({ role: 'quality_management_staff', id: 'q1', fullName: 'Quality' }),
      json: vi.fn()
    } as any;

    await requirePermission('import-plans:create')(c, next);
    expect(next).toHaveBeenCalledTimes(1);

    await requirePermission('import-plans:submit')(c, next);
    expect(next).toHaveBeenCalledTimes(2);
  });

  it('should allow accounting_staff to approve and reject import plans', async () => {
    const next = vi.fn();
    const c = {
      get: vi.fn().mockReturnValue({ role: 'accounting_staff', id: 'a1', fullName: 'Accounting' }),
      json: vi.fn()
    } as any;

    await requirePermission('import-plans:approve')(c, next);
    expect(next).toHaveBeenCalledTimes(1);

    await requirePermission('import-plans:reject')(c, next);
    expect(next).toHaveBeenCalledTimes(2);
  });

  it('should allow warehouse_director to manage import requests', async () => {
    const next = vi.fn();
    const c = {
      get: vi.fn().mockReturnValue({ role: 'warehouse_director', id: 'd1', fullName: 'Director' }),
      json: vi.fn()
    } as any;

    await requirePermission('import-requests:approve')(c, next);
    expect(next).toHaveBeenCalledTimes(1);

    await requirePermission('import-requests:reject')(c, next);
    expect(next).toHaveBeenCalledTimes(2);
  });

  it('should allow viewing reference data for all workflow roles', async () => {
    const roles = ['quality_management_staff', 'accounting_staff', 'warehouse_director'];
    const permissions = ['products:view', 'suppliers:view', 'warehouses:view'];

    for (const role of roles) {
      for (const permission of permissions) {
        const next = vi.fn();
        const c = {
          get: vi.fn().mockReturnValue({ role, id: 'u1', fullName: 'User' }),
          json: vi.fn()
        } as any;
        await requirePermission(permission)(c, next);
        expect(next, `Role ${role} should have permission ${permission}`).toHaveBeenCalled();
      }
    }
  });

  it('should allow quality_management_staff goods receipt permissions', async () => {
    const permissions = [
      'goods-receipts:view',
      'goods-receipts:create',
      'goods-receipts:inspect',
      'goods-receipts:sign',
      'goods-receipts:label',
      'goods-receipts:complete-inspection',
    ];

    for (const permission of permissions) {
      const next = vi.fn();
      const c = {
        get: vi.fn().mockReturnValue({ role: 'quality_management_staff', id: 'q1', fullName: 'Quality' }),
        json: vi.fn()
      } as any;

      await requirePermission(permission)(c, next);
      expect(next, `quality_management_staff should have ${permission}`).toHaveBeenCalled();
    }
  });

  it('should allow warehouse_director goods receipt permissions', async () => {
    const nextView = vi.fn();
    const cView = {
      get: vi.fn().mockReturnValue({ role: 'warehouse_director', id: 'd1', fullName: 'Director' }),
      json: vi.fn()
    } as any;
    await requirePermission('goods-receipts:view')(cView, nextView);
    expect(nextView).toHaveBeenCalled();

    const nextDefect = vi.fn();
    const cDefect = {
      get: vi.fn().mockReturnValue({ role: 'warehouse_director', id: 'd1', fullName: 'Director' }),
      json: vi.fn()
    } as any;
    await requirePermission('goods-receipts:handle-defects')(cDefect, nextDefect);
    expect(nextDefect).toHaveBeenCalled();
  });

  it('should allow warehouse_operator goods receipt permissions', async () => {
    const nextView = vi.fn();
    const cView = {
      get: vi.fn().mockReturnValue({ role: 'warehouse_operator', id: 'o1', fullName: 'Operator' }),
      json: vi.fn()
    } as any;
    await requirePermission('goods-receipts:view')(cView, nextView);
    expect(nextView).toHaveBeenCalled();

    const nextWarehouseIn = vi.fn();
    const cWarehouseIn = {
      get: vi.fn().mockReturnValue({ role: 'warehouse_operator', id: 'o1', fullName: 'Operator' }),
      json: vi.fn()
    } as any;
    await requirePermission('goods-receipts:warehouse-in')(cWarehouseIn, nextWarehouseIn);
    expect(nextWarehouseIn).toHaveBeenCalled();
  });

  it('should block accounting_staff from goods receipt permissions', async () => {
    const deniedPermissions = [
      'goods-receipts:view',
      'goods-receipts:create',
      'goods-receipts:inspect',
      'goods-receipts:warehouse-in',
    ];

    for (const permission of deniedPermissions) {
      const next = vi.fn();
      const c = {
        get: vi.fn().mockReturnValue({ role: 'accounting_staff', id: 'a1', fullName: 'Accounting' }),
        json: vi.fn().mockImplementation((body, status) => ({ body, status }))
      } as any;

      await requirePermission(permission)(c, next);
      expect(next, `accounting_staff should not have ${permission}`).not.toHaveBeenCalled();
      expect(c.json).toHaveBeenCalledWith(expect.objectContaining({
        ok: false,
        error: expect.objectContaining({ code: 'FORBIDDEN' })
      }), 403);
    }
  });
});
