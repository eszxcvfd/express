import { Context, Next } from 'hono';
import { db } from '../db';
import { auditEntries } from '../db/schema';

/**
 * Mapping of roles to their permitted actions.
 * '*' is a wildcard for all permissions.
 * 'module:*' is a wildcard for all actions within a module.
 */
const ROLE_PERMISSIONS: Record<string, string[]> = {
  system_administrator: ['*'],
  hr_manager: [
    'users:*',
    'audit:view',
  ],
  warehouse_director: [
    'inventory:view',
    'orders:view',
    'reports:view',
    'users:view',
    'audit:view',
    'import-requests:*',
    'purchase-orders:view',
    'purchase-orders:respond',
    'products:view',
    'suppliers:view',
    'warehouses:view',
    'goods-receipts:view',
    'goods-receipts:handle-defects',
    'goods-receipts:resolve-defects',
  ],
  warehouse_operations_manager: [
    'inventory:*',
    'orders:*',
    'tasks:*',
    'reports:view',
    'products:view',
    'suppliers:view',
    'warehouses:view',
  ],
  warehouse_operator: [
    'inventory:view',
    'tasks:execute',
    'products:view',
    'goods-receipts:view',
    'goods-receipts:warehouse-in',
  ],
  accounting_staff: [
    'reports:view',
    'inventory:view',
    'import-plans:view',
    'import-plans:approve',
    'import-plans:reject',
    'purchase-orders:view',
    'purchase-orders:respond',
    'purchase-orders:cancel',
    'products:view',
    'suppliers:view',
    'warehouses:view',
  ],
  quality_management_staff: [
    'inventory:view',
    'quality:*',
    'import-plans:view',
    'import-plans:create',
    'import-plans:submit',
    'products:view',
    'suppliers:view',
    'warehouses:view',
    'goods-receipts:view',
    'goods-receipts:create',
    'goods-receipts:inspect',
    'goods-receipts:handle-defects',
    'goods-receipts:sign',
    'goods-receipts:label',
    'goods-receipts:complete-inspection',
  ],
  supplier_portal: [
    'purchase-orders:view',
    'purchase-orders:respond',
    'products:view',
  ],
};

/**
 * Middleware factory to enforce RBAC.
 * Checks if the authenticated user (from context) has the required permission.
 * Logs unauthorized access attempts to audit log.
 */
export const requirePermission = (permission: string) => {
  return async (c: Context, next: Next) => {
    const user = c.get('user');

    if (!user) {
      return c.json(
        {
          ok: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Bạn cần đăng nhập để thực hiện chức năng này',
          },
        },
        401
      );
    }

    const permissions = ROLE_PERMISSIONS[user.role] || [];
    const hasPermission =
      permissions.includes('*') ||
      permissions.includes(permission) ||
      permissions.some(
        (p) => p.endsWith(':*') && permission.startsWith(p.split(':')[0] + ':')
      );

    if (!hasPermission) {
      // Log unauthorized access
      try {
        await db.insert(auditEntries).values({
          recordId: '00000000-0000-0000-0000-000000000000',
          recordTable: 'system',
          actorId: user.id || 'anonymous',
          actorName: user.fullName || 'Unknown',
          actionType: 'unauthorized_access',
          diff: { requestedPermission: permission },
        });
      } catch (error) {
        console.error('Failed to log unauthorized access:', error);
      }

      return c.json(
        {
          ok: false,
          error: {
            code: 'FORBIDDEN',
            message: 'Bạn không có quyền truy cập chức năng này',
          },
        },
        403
      );
    }

    await next();
  };
};

/**
 * Check if a user has a specific permission.
 */
export const hasPermission = (user: any, permission: string): boolean => {
  if (!user) return false;
  const permissions = ROLE_PERMISSIONS[user.role] || [];
  return (
    permissions.includes('*') ||
    permissions.includes(permission) ||
    permissions.some(
      (p) => p.endsWith(':*') && permission.startsWith(p.split(':')[0] + ':')
    )
  );
};
