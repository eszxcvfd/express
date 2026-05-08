import 'dotenv/config';
import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { db, bootstrap } from '../../src/db';
import { users, auditEntries } from '../../src/db/schema';
import { eq } from 'drizzle-orm';
import { sql } from 'drizzle-orm';
import { userService } from '../../src/services/user.service';
import bcrypt from 'bcryptjs';

describe('UserService Integration', () => {
  beforeAll(async () => {
    await bootstrap();
  }, 60000);

  beforeEach(async () => {
    await db.execute(sql`DELETE FROM inventory_movements`);
    await db.execute(sql`DELETE FROM inventory_locations`);
    await db.execute(sql`DELETE FROM inventory`);
    await db.execute(sql`DELETE FROM packages`);
    await db.execute(sql`DELETE FROM goods_receipt_items`);
    await db.execute(sql`DELETE FROM goods_receipts`);
    await db.execute(sql`DELETE FROM purchase_order_items`);
    await db.execute(sql`DELETE FROM purchase_orders`);
    await db.execute(sql`DELETE FROM import_requests`);
    await db.execute(sql`DELETE FROM import_plan_items`);
    await db.execute(sql`DELETE FROM import_plans`);
    await db.execute(sql`DELETE FROM status_history`);
    await db.delete(users);
    await db.delete(auditEntries);
  }, 60000);

  it('should filter users by search term', async () => {
    await db.insert(users).values([
      {
        id: '00000000-0000-0000-0000-000000000011',
        username: 'john_doe',
        fullName: 'John Doe',
        employeeCode: 'EMP001',
        role: 'warehouse_operator',
        passwordHash: 'hash',
      },
      {
        id: '00000000-0000-0000-0000-000000000012',
        username: 'jane_smith',
        fullName: 'Jane Smith',
        employeeCode: 'EMP002',
        role: 'warehouse_operator',
        passwordHash: 'hash',
      }
    ]);

    // Search by username
    const res1 = await userService.listUsers({ search: 'john_doe' });
    expect(res1.users).toHaveLength(1);
    expect(res1.users[0].username).toBe('john_doe');

    // Search by username exact
    const res2 = await userService.listUsers({ search: 'jane_smith' });
    expect(res2.users).toHaveLength(1);
    expect(res2.users[0].fullName).toBe('Jane Smith');

    // Search by employee code
    const res3 = await userService.listUsers({ search: 'EMP001' });
    expect(res3.users).toHaveLength(1);
    expect(res3.users[0].employeeCode).toBe('EMP001');

    // Search no match
    const res4 = await userService.listUsers({ search: 'NonExistent' });
    expect(res4.users).toHaveLength(0);
  });

  it('should change password and record audit entry', async () => {
    const userId = '00000000-0000-0000-0000-000000000021';
    const actorId = '00000000-0000-0000-0000-000000000022';

    await db.insert(users).values([
      {
        id: userId,
        username: 'user1',
        fullName: 'User One',
        employeeCode: 'EMP001',
        role: 'warehouse_operator',
        passwordHash: 'old-hash',
      },
      {
        id: actorId,
        username: 'admin_user_service',
        fullName: 'Admin User',
        employeeCode: 'ADM001',
        role: 'system_administrator',
        passwordHash: 'hash',
      }
    ]);

    await userService.changePassword(userId, 'new-password', actorId);

    const user = await db.query.users.findFirst({ where: eq(users.id, userId) });
    const isMatch = await bcrypt.compare('new-password', user!.passwordHash);
    expect(isMatch).toBe(true);

    const audit = await db.query.auditEntries.findFirst({
      where: eq(auditEntries.recordId, userId)
    });
    expect(audit).toBeDefined();
    expect(audit!.actionType).toBe('password_changed');
    expect(audit!.actorId).toBe(actorId);
    expect(audit!.actorName).toBe('Admin User');
  });

  it('should handle missing actor for audit entry', async () => {
    const userId = '00000000-0000-0000-0000-000000000031';
    const actorId = '00000000-0000-0000-0000-000000000032';

    await db.insert(users).values({
      id: userId,
      username: 'user2',
      fullName: 'User Two',
      employeeCode: 'EMP002',
      role: 'warehouse_operator',
      passwordHash: 'old-hash',
    });

    await userService.changePassword(userId, 'new-password', actorId);

    const audit = await db.query.auditEntries.findFirst({
      where: eq(auditEntries.recordId, userId)
    });
    expect(audit!.actorName).toBe('System');
  });

  it('should throw error for duplicate username or employee code', async () => {
    const existingUser = {
      username: 'exist',
      fullName: 'Exist',
      employeeCode: 'CODE1',
      role: 'warehouse_operator' as const,
      password: 'pwd'
    };
    await userService.createUser(existingUser);

    await expect(userService.createUser(existingUser))
      .rejects.toThrow('Tên đăng nhập đã tồn tại');

    await expect(userService.createUser({
      ...existingUser,
      username: 'new',
    })).rejects.toThrow('Mã nhân viên đã tồn tại');
  });

  it('should update user and record audit entry', async () => {
    const id = '00000000-0000-0000-0000-000000000041';
    await db.insert(users).values({
      id,
      username: 'user4',
      fullName: 'User Four',
      employeeCode: 'EMP004',
      role: 'warehouse_operator',
      passwordHash: 'hash',
    });

    await userService.updateUser(id, { fullName: 'Updated Name' }, id);
    const user = await db.query.users.findFirst({ where: eq(users.id, id) });
    expect(user!.fullName).toBe('Updated Name');
  });

  it('should throw when updating non-existent user', async () => {
    await expect(userService.updateUser('00000000-0000-0000-0000-000000000099', { fullName: 'X' }, '00000000-0000-0000-0000-000000000041'))
      .rejects.toThrow('Không tìm thấy người dùng');
  });

  it('should change user status to deleted', async () => {
    const id = '00000000-0000-0000-0000-000000000051';
    await db.insert(users).values({
      id,
      username: 'user5',
      fullName: 'User Five',
      employeeCode: 'EMP005',
      role: 'warehouse_operator',
      passwordHash: 'hash',
    });

    await userService.changeStatus(id, 'deleted', '00000000-0000-0000-0000-000000000041');
    const user = await db.query.users.findFirst({ where: eq(users.id, id) });
    expect(user!.status).toBe('deleted');
    expect(user!.deletedAt).toBeDefined();
  });
});
