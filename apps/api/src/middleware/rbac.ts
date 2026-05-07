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
    'users:view',
    'users:create',
    'users:update',
    'users:status',
    'users:role',
    'audit:view',
  ],
  warehouse_director: [
    'inventory:view',
    'orders:view',
    'reports:view',
    'users:view',
    'audit:view',
  ],
  warehouse_operations_manager: [
    'inventory:*',
    'orders:*',
    'tasks:*',
    'reports:view',
  ],
  warehouse_operator: [
    'inventory:view',
    'tasks:execute',
  ],
  accounting_staff: [
    'reports:view',
    'inventory:view',
  ],
  quality_management_staff: [
    'inventory:view',
    'quality:*',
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

