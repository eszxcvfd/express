import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { db, bootstrap } from '../../src/db';
import { userService } from '../../src/services/user.service';
import { users, auditEntries } from '../../src/db/schema';
import { eq } from 'drizzle-orm';

describe('UserService', () => {
  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = '';
    await bootstrap();
  });

  beforeEach(async () => {
    // Clean tables before each test
    await db.delete(users);
    await db.delete(auditEntries);
  });

  describe('createUser', () => {
    it('should create a new user and record audit log', async () => {
      const input = {
        username: 'testuser',
        password: 'password123',
        fullName: 'Test User',
        employeeCode: 'EMP001',
        role: 'warehouse_operator' as const,
        email: 'test@example.com'
      };

      const user = await userService.createUser(input);
      expect(user).toBeDefined();
      expect(user.username).toBe(input.username);
      expect(user.passwordHash).toBeDefined();
      expect(user.passwordHash).not.toBe(input.password);
      
      const logs = await db.select().from(auditEntries).where(eq(auditEntries.actionType, 'user_created'));
      expect(logs.length).toBe(1);
    });

    it('should throw 409 error on duplicate username', async () => {
      const input = {
        username: 'dup',
        password: 'password123',
        fullName: 'Dup',
        employeeCode: 'EMP002',
        role: 'warehouse_operator' as const
      };
      await userService.createUser(input);
      
      const promise = userService.createUser({ ...input, employeeCode: 'EMP003' });
      await expect(promise).rejects.toThrow();
      try {
        await promise;
      } catch (e: any) {
        expect(e.code).toBe('USERNAME_EXISTS');
      }
    });
  });

  describe('findByUsername', () => {
    it('should find a user by username', async () => {
      await userService.createUser({
        username: 'findme',
        password: 'password123',
        fullName: 'Find Me',
        employeeCode: 'EMP004',
        role: 'warehouse_operator' as const
      });
      
      const user = await userService.findByUsername('findme');
      expect(user).toBeDefined();
      expect(user.username).toBe('findme');
    });

    it('should return null if user not found', async () => {
      const user = await userService.findByUsername('nonexistent');
      expect(user).toBeNull();
    });
  });

  describe('verifyPassword', () => {
    it('should return true for correct password', async () => {
      const user = await userService.createUser({
        username: 'auth',
        password: 'correct-password',
        fullName: 'Auth',
        employeeCode: 'EMP005',
        role: 'warehouse_operator' as const
      });
      
      const isValid = await userService.verifyPassword('correct-password', user.passwordHash);
      expect(isValid).toBe(true);
    });

    it('should return false for wrong password', async () => {
      const user = await userService.createUser({
        username: 'auth2',
        password: 'correct-password',
        fullName: 'Auth2',
        employeeCode: 'EMP006',
        role: 'warehouse_operator' as const
      });
      
      const isValid = await userService.verifyPassword('wrong-password', user.passwordHash);
      expect(isValid).toBe(false);
    });
  });

  describe('changeStatus', () => {
    it('should change user status and record audit log', async () => {
      const user = await userService.createUser({
        username: 'status',
        password: 'password123',
        fullName: 'Status',
        employeeCode: 'EMP007',
        role: 'warehouse_operator' as const
      });
      
      await userService.changeStatus(user.id, 'locked', '550e8400-e29b-41d4-a716-446655440001');
      
      const updated = await userService.findByUsername('status');
      expect(updated.status).toBe('locked');
      
      const logs = await db.select().from(auditEntries).where(eq(auditEntries.actionType, 'user_locked'));
      expect(logs.length).toBe(1);
    });

    it('should throw error if user tries to delete themselves', async () => {
      const user = await userService.createUser({
        username: 'self',
        password: 'password123',
        fullName: 'Self',
        employeeCode: 'EMP008',
        role: 'warehouse_operator' as const
      });
      
      await expect(userService.changeStatus(user.id, 'deleted', user.id))
        .rejects.toThrow('Bạn không thể tự xóa tài khoản của chính mình');
    });
  });

  describe('changeRole', () => {
    it('should change user role and record audit log with diff', async () => {
      const user = await userService.createUser({
        username: 'role',
        password: 'password123',
        fullName: 'Role',
        employeeCode: 'EMP009',
        role: 'warehouse_operator' as const
      });
      
      await userService.changeRole(user.id, 'warehouse_operations_manager', '550e8400-e29b-41d4-a716-446655440001');
      
      const updated = await userService.findByUsername('role');
      expect(updated.role).toBe('warehouse_operations_manager');
      
      const logs = await db.select().from(auditEntries).where(eq(auditEntries.actionType, 'role_changed'));
      expect(logs.length).toBe(1);
      expect(logs[0].diff).toEqual({ before: 'warehouse_operator', after: 'warehouse_operations_manager' });
    });
  });

  describe('listUsers', () => {
    it('should list users with pagination and filters', async () => {
      await userService.createUser({
        username: 'user1',
        password: 'password123',
        fullName: 'User One',
        employeeCode: 'E1',
        role: 'warehouse_operator' as const
      });
      await userService.createUser({
        username: 'user2',
        password: 'password123',
        fullName: 'User Two',
        employeeCode: 'E2',
        role: 'warehouse_operator' as const
      });
      
      const result = await userService.listUsers({ limit: 1, offset: 0 });
      expect(result.users.length).toBe(1);
      expect(result.total).toBe(2);
    });

    it('should filter users by status', async () => {
       const u = await userService.createUser({
        username: 'user3',
        password: 'password123',
        fullName: 'User Three',
        employeeCode: 'E3',
        role: 'warehouse_operator' as const
      });
      await userService.changeStatus(u.id, 'inactive', '550e8400-e29b-41d4-a716-446655440001');
      
      const activeOnly = await userService.listUsers({ status: 'active' });
      expect(activeOnly.users.every(u => u.status === 'active')).toBe(true);
      
      const inactiveOnly = await userService.listUsers({ status: 'inactive' });
      expect(inactiveOnly.users.length).toBe(1);
    });
  });
});
