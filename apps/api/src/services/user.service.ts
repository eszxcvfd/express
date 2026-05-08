import { db } from '../db';
import { users, auditEntries } from '../db/schema';
import { eq, and, ne, or, ilike } from 'drizzle-orm';
import { CreateUserRequest, UpdateUserRequest, UserRole, UserStatus } from '@wms/shared';
import bcrypt from 'bcryptjs';

import { sql } from 'drizzle-orm';

export class UserService {
  async findByUsername(username: string): Promise<any> {
    const { users: query } = db.query;
    return (await query.findFirst({
      where: and(
        eq(users.username, username),
        ne(users.status, 'deleted')
      )
    })) || null;
  }

  async findById(id: string): Promise<any> {
    const { users: query } = db.query;
    return (await query.findFirst({
      where: and(
        eq(users.id, id),
        ne(users.status, 'deleted')
      )
    })) || null;
  }

  async verifyPassword(plain: string, hash: string): Promise<boolean> {
    return await bcrypt.compare(plain, hash);
  }

  async createUser(data: CreateUserRequest): Promise<any> {
    // Check duplicate username
    const existingUsername = await db.query.users.findFirst({
      where: eq(users.username, data.username)
    });
    if (existingUsername) {
      const error = new Error('Tên đăng nhập đã tồn tại');
      (error as any).code = 'USERNAME_EXISTS';
      throw error;
    }

    // Check duplicate employee code
    const existingCode = await db.query.users.findFirst({
      where: eq(users.employeeCode, data.employeeCode)
    });
    if (existingCode) {
      const error = new Error('Mã nhân viên đã tồn tại');
      (error as any).code = 'EMPLOYEE_CODE_EXISTS';
      throw error;
    }

    // Check supplier_portal requirements
    if (data.role === 'supplier_portal') {
      if (!data.supplierId) {
        throw new Error('Role supplier_portal yêu cầu supplierId');
      }
      const existingSupplierUser = await db.query.users.findFirst({
        where: eq(users.supplierId, data.supplierId)
      });
      if (existingSupplierUser) {
        const error = new Error('Nhà cung cấp này đã có tài khoản portal');
        (error as any).code = 'SUPPLIER_USER_EXISTS';
        throw error;
      }
    }

    const passwordHash = await bcrypt.hash(data.password, 10);
    
    const [newUser] = await db.insert(users).values({
      username: data.username,
      passwordHash,
      fullName: data.fullName,
      employeeCode: data.employeeCode,
      role: data.role,
      email: data.email,
      supplierId: data.supplierId,
      status: 'active'
    }).returning();

    await db.insert(auditEntries).values({
      recordId: newUser.id,
      recordTable: 'users',
      actorId: newUser.id,
      actorName: newUser.fullName,
      actionType: 'user_created'
    });

    return newUser;
  }

  async updateUser(id: string, data: UpdateUserRequest, actorId: string): Promise<any> {
    const existing = await db.query.users.findFirst({ where: eq(users.id, id) });
    if (!existing) throw new Error('Không tìm thấy người dùng');

    if (data.supplierId && data.supplierId !== existing.supplierId) {
      const existingSupplierUser = await db.query.users.findFirst({
        where: and(eq(users.supplierId, data.supplierId), ne(users.id, id))
      });
      if (existingSupplierUser) {
        throw new Error('Nhà cung cấp này đã có tài khoản portal');
      }
    }

    const [updated] = await db.update(users)
      .set({
        ...data,
        updatedAt: new Date()
      })
      .where(eq(users.id, id))
      .returning();

    const actor = await db.query.users.findFirst({ where: eq(users.id, actorId) });

    await db.insert(auditEntries).values({
      recordId: id,
      recordTable: 'users',
      actorId: actorId,
      actorName: actor?.fullName || 'System',
      actionType: 'user_updated',
      diff: { before: existing, after: updated }
    });

    return updated;
  }

  async changeStatus(id: string, status: UserStatus, actorId: string): Promise<void> {
    if (status === 'deleted' && id === actorId) {
      throw new Error('Bạn không thể tự xóa tài khoản của chính mình');
    }

    const existing = await db.query.users.findFirst({ where: eq(users.id, id) });
    if (!existing) throw new Error('Không tìm thấy người dùng');

    const actionType = status === 'locked' ? 'user_locked' : 
                      status === 'active' ? 'user_unlocked' : 
                      status === 'inactive' ? 'user_deactivated' : 
                      status === 'deleted' ? 'user_deleted' : 'user_updated';

    await db.update(users)
      .set({ 
        status, 
        updatedAt: new Date(),
        deletedAt: status === 'deleted' ? new Date() : null
      })
      .where(eq(users.id, id));

    const actor = await db.query.users.findFirst({ where: eq(users.id, actorId) });

    await db.insert(auditEntries).values({
      recordId: id,
      recordTable: 'users',
      actorId: actorId,
      actorName: actor?.fullName || 'System',
      actionType
    });
  }

  async changeRole(id: string, role: UserRole, actorId: string): Promise<void> {
    const existing = await db.query.users.findFirst({ where: eq(users.id, id) });
    if (!existing) throw new Error('Không tìm thấy người dùng');

    await db.update(users)
      .set({ role, updatedAt: new Date() })
      .where(eq(users.id, id));

    const actor = await db.query.users.findFirst({ where: eq(users.id, actorId) });

    await db.insert(auditEntries).values({
      recordId: id,
      recordTable: 'users',
      actorId: actorId,
      actorName: actor?.fullName || 'System',
      actionType: 'role_changed',
      diff: { before: existing.role, after: role }
    });
  }

  async listUsers(filters: { 
    status?: UserStatus; 
    role?: string;
    search?: string; 
    limit?: number; 
    offset?: number; 
  }): Promise<{ users: any[]; total: number }> {
    const { status, role, search, limit = 50, offset = 0 } = filters;
    
    let whereClause: any = ne(users.status, 'deleted');
    if (status) {
      whereClause = and(whereClause, eq(users.status, status));
    }
    if (role) {
      whereClause = and(whereClause, eq(users.role, role as UserRole));
    }

    if (search) {
      whereClause = and(
        whereClause,
        or(
          ilike(users.username, `%${search}%`),
          ilike(users.fullName, `%${search}%`),
          ilike(users.employeeCode, `%${search}%`)
        )
      );
    }

    const results = await db.query.users.findMany({
      where: whereClause,
      limit,
      offset,
      orderBy: [users.createdAt]
    });

    const countResult = await db.execute(sql`SELECT count(*) FROM users WHERE ${whereClause}`);
    const total = Number(countResult.rows[0].count);

    const safeUsers = results.map((record: any) => {
      const { passwordHash, ...u } = record;
      return u;
    });
    return { users: safeUsers, total };
  }

  async changePassword(id: string, plain: string, actorId: string): Promise<void> {
    const passwordHash = await bcrypt.hash(plain, 10);
    await db.update(users)
      .set({ passwordHash, updatedAt: new Date() })
      .where(eq(users.id, id));

    const actor = await db.query.users.findFirst({ where: eq(users.id, actorId) });

    await db.insert(auditEntries).values({
      recordId: id,
      recordTable: 'users',
      actorId: actorId,
      actorName: actor?.fullName || 'System',
      actionType: 'password_changed'
    });
  }
}

export const userService = new UserService();
