import { Hono } from 'hono';
import { userService } from '../services/user.service';
import { requirePermission } from '../middleware/rbac';
import { redis } from '../lib/redis';
import { CreateUserSchema, UpdateUserSchema, ChangeStatusSchema, ChangePasswordSchema, ChangeRoleSchema } from '@wms/shared';
import { z } from 'zod';
import { Env } from '../index';

const router = new Hono<Env>();

// GET /api/v1/users - List users
router.get('/', requirePermission('users:view'), async (c) => {
  const { status, role, search, page, limit } = c.req.query();
  const pageNum = Number(page) || 1;
  const limitNum = Number(limit) || 50;
  const offset = (pageNum - 1) * limitNum;

  const result = await userService.listUsers({
    status: status as any,
    role,
    search,
    limit: limitNum,
    offset
  });

  return c.json({
    ok: true,
    data: result.users,
    meta: {
      total: result.total,
      page: pageNum,
      limit: limitNum
    }
  });
});

// POST /api/v1/users - Create user
router.post('/', requirePermission('users:create'), async (c) => {
  try {
    const body = await c.req.json();
    const data = CreateUserSchema.parse(body);
    const newUser = await userService.createUser(data);
    return c.json({ ok: true, data: newUser }, 201);
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return c.json({ ok: false, error: { code: 'VALIDATION_ERROR', message: 'Dữ liệu không hợp lệ', fields: error.flatten().fieldErrors } }, 422);
    }
    return c.json({ ok: false, error: { code: error.code || 'BAD_REQUEST', message: error.message } }, 400);
  }
});

// GET /api/v1/users/:id - Get user by ID
router.get('/:id', async (c) => {
  const id = c.req.param('id');
  const user = c.get('user');

  // RBAC: users:view or self
  if (user.id !== id) {
    const middleware = requirePermission('users:view');
    let hasAccess = false;
    await middleware(c, async () => { hasAccess = true; });
    if (!hasAccess) return;
  }

  const targetUser = await userService.findById(id);
  if (!targetUser) {
    return c.json({ ok: false, error: { code: 'NOT_FOUND', message: 'Không tìm thấy người dùng' } }, 404);
  }

  return c.json({ ok: true, data: targetUser });
});

// PATCH /api/v1/users/:id - Update user profile
router.patch('/:id', async (c) => {
  const id = c.req.param('id');
  const user = c.get('user');

  // RBAC: users:update or self
  if (user.id !== id) {
    const middleware = requirePermission('users:update');
    let hasAccess = false;
    await middleware(c, async () => { hasAccess = true; });
    if (!hasAccess) return;
  }

  try {
    const body = await c.req.json();
    const data = UpdateUserSchema.parse(body);
    const updated = await userService.updateUser(id, data, user.id);
    return c.json({ ok: true, data: updated });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return c.json({ ok: false, error: { code: 'VALIDATION_ERROR', message: 'Dữ liệu không hợp lệ', fields: error.flatten().fieldErrors } }, 422);
    }
    return c.json({ ok: false, error: { code: 'BAD_REQUEST', message: error.message } }, 400);
  }
});

// PATCH /api/v1/users/:id/status - Change user status
router.patch('/:id/status', requirePermission('users:status'), async (c) => {
  const id = c.req.param('id');
  if (!id) {
    return c.json({ ok: false, error: { code: 'BAD_REQUEST', message: 'Thiếu ID người dùng' } }, 400);
  }
  const user = c.get('user');
  if (!user?.id) {
    return c.json({ ok: false, error: { code: 'UNAUTHORIZED', message: 'Chưa xác thực người dùng' } }, 401);
  }

  try {
    const body = await c.req.json();
    const { status } = ChangeStatusSchema.parse(body);

    await userService.changeStatus(id, status, user.id!);
    
    // CRITICAL: Invalidate session in Redis if status is not active
    if (status !== 'active') {
      await redis.del(`session:active:${id}`);
    }

    return c.json({ ok: true, message: 'Cập nhật trạng thái thành công' });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return c.json({ ok: false, error: { code: 'VALIDATION_ERROR', message: 'Dữ liệu không hợp lệ', fields: error.flatten().fieldErrors } }, 422);
    }
    return c.json({ ok: false, error: { code: 'BAD_REQUEST', message: error.message } }, 400);
  }
});

// PATCH /api/v1/users/:id/role - Change user role
router.patch('/:id/role', requirePermission('users:role'), async (c) => {
  const id = c.req.param('id');
  if (!id) {
    return c.json({ ok: false, error: { code: 'BAD_REQUEST', message: 'Thiếu ID người dùng' } }, 400);
  }
  const user = c.get('user');
  if (!user?.id) {
    return c.json({ ok: false, error: { code: 'UNAUTHORIZED', message: 'Chưa xác thực người dùng' } }, 401);
  }

  try {
    const body = await c.req.json();
    const { role } = ChangeRoleSchema.parse(body);

    await userService.changeRole(id, role, user.id!);
    
    // Invalidate session to force re-login with new role
    await redis.del(`session:active:${id}`);

    return c.json({ ok: true, message: 'Cập nhật vai trò thành công' });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return c.json({ ok: false, error: { code: 'VALIDATION_ERROR', message: 'Dữ liệu không hợp lệ', fields: error.flatten().fieldErrors } }, 422);
    }
    return c.json({ ok: false, error: { code: 'BAD_REQUEST', message: error.message } }, 400);
  }
});

// PATCH /api/v1/users/:id/password - Change password
router.patch('/:id/password', async (c) => {
  const id = c.req.param('id');
  const user = c.get('user');

  try {
    const body = await c.req.json();
    const { currentPassword, newPassword } = ChangePasswordSchema.parse(body);

    const isSelf = user.id === id;

    if (isSelf) {
      if (!currentPassword) {
        return c.json({ ok: false, error: { code: 'BAD_REQUEST', message: 'Cần mật khẩu hiện tại để đổi mật khẩu' } }, 400);
      }
      const targetUser = await userService.findById(id);
      if (!targetUser || !targetUser.passwordHash) {
        return c.json({ ok: false, error: { code: 'NOT_FOUND', message: 'Không tìm thấy người dùng' } }, 404);
      }
      const isMatch = await userService.verifyPassword(currentPassword, targetUser.passwordHash);
      if (!isMatch) {
        return c.json({ ok: false, error: { code: 'UNAUTHORIZED', message: 'Mật khẩu hiện tại không chính xác' } }, 401);
      }
    } else {
      // RBAC: users:update (e.g. Admin resetting password)
      const middleware = requirePermission('users:update');
      let hasAccess = false;
      await middleware(c, async () => { hasAccess = true; });
      if (!hasAccess) return;
    }

    await userService.changePassword(id, newPassword, user.id);
    return c.json({ ok: true, message: 'Đổi mật khẩu thành công' });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return c.json({ ok: false, error: { code: 'VALIDATION_ERROR', message: 'Dữ liệu không hợp lệ', fields: error.flatten().fieldErrors } }, 422);
    }
    return c.json({ ok: false, error: { code: 'BAD_REQUEST', message: error.message } }, 400);
  }
});

export default router;
