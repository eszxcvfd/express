import 'dotenv/config';
import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { db, bootstrap } from '../../src/db';
import { users, auditEntries } from '../../src/db/schema';
import { eq } from 'drizzle-orm';
import app from '../../src/index';
import bcrypt from 'bcryptjs';

describe('Audit Log Integration', () => {
  let adminToken: string;
  let hrToken: string;
  let operatorToken: string;

  beforeAll(async () => {
    await bootstrap();
  }, 60000);

  beforeEach(async () => {
    await db.delete(users);
    await db.delete(auditEntries);

    const passwordHash = await bcrypt.hash('password123', 10);

    // Create users with different roles
    await db.insert(users).values([
      {
        id: '00000000-0000-0000-0000-000000000001',
        username: 'admin',
        passwordHash,
        fullName: 'System Admin',
        employeeCode: 'ADM001',
        role: 'system_administrator',
      },
      {
        id: '00000000-0000-0000-0000-000000000002',
        username: 'hr_manager',
        passwordHash,
        fullName: 'HR Manager',
        employeeCode: 'HR001',
        role: 'hr_manager',
      },
      {
        id: '00000000-0000-0000-0000-000000000003',
        username: 'operator',
        passwordHash,
        fullName: 'Warehouse Operator',
        employeeCode: 'OP001',
        role: 'warehouse_operator',
      }
    ]);

    // Create dummy audit logs
    await db.insert(auditEntries).values([
      {
        recordId: '11111111-1111-1111-1111-111111111111',
        recordTable: 'users',
        actorId: '00000000-0000-0000-0000-000000000001',
        actorName: 'System Admin',
        actionType: 'created',
        diff: { status: 'active' },
        createdAt: new Date('2024-01-01T10:00:00Z'),
      },
      {
        recordId: '22222222-2222-2222-2222-222222222222',
        recordTable: 'inventory',
        actorId: '00000000-0000-0000-0000-000000000002',
        actorName: 'HR Manager',
        actionType: 'updated',
        diff: { quantity: 10 },
        createdAt: new Date('2024-01-02T10:00:00Z'),
      },
      {
        recordId: '33333333-3333-3333-3333-333333333333',
        recordTable: 'orders',
        actorId: '00000000-0000-0000-0000-000000000001',
        actorName: 'System Admin',
        actionType: 'deleted',
        createdAt: new Date('2024-01-03T10:00:00Z'),
      }
    ]);

    // Helper to get tokens
    const login = async (username: string) => {
      const res = await app.request('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password: 'password123' })
      });
      const body = await res.json();
      return body.data.token;
    };

    adminToken = await login('admin');
    hrToken = await login('hr_manager');
    operatorToken = await login('operator');

    // Clear audit entries again because login creates audit entries
    await db.delete(auditEntries);

    // Re-insert dummy audit logs
    await db.insert(auditEntries).values([
      {
        recordId: '11111111-1111-1111-1111-111111111111',
        recordTable: 'users',
        actorId: '00000000-0000-0000-0000-000000000001',
        actorName: 'System Admin',
        actionType: 'created',
        diff: { status: 'active' },
        createdAt: new Date('2024-01-01T10:00:00Z'),
      },
      {
        recordId: '22222222-2222-2222-2222-222222222222',
        recordTable: 'inventory',
        actorId: '00000000-0000-0000-0000-000000000002',
        actorName: 'HR Manager',
        actionType: 'updated',
        diff: { quantity: 10 },
        createdAt: new Date('2024-01-02T10:00:00Z'),
      },
      {
        recordId: '33333333-3333-3333-3333-333333333333',
        recordTable: 'orders',
        actorId: '00000000-0000-0000-0000-000000000001',
        actorName: 'System Admin',
        actionType: 'deleted',
        createdAt: new Date('2024-01-03T10:00:00Z'),
      }
    ]);
  }, 60000);

  it('should allow admin to list audit logs', async () => {
    const res = await app.request('/api/v1/audit', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.data).toHaveLength(3);
    expect(body.meta.total).toBe(3);
  });

  it('should allow HR manager (with audit:view) to list audit logs', async () => {
    const res = await app.request('/api/v1/audit', {
      headers: { Authorization: `Bearer ${hrToken}` }
    });
    expect(res.status).toBe(200);
  });

  it('should forbid operator (without audit:view) from listing audit logs', async () => {
    const res = await app.request('/api/v1/audit', {
      headers: { Authorization: `Bearer ${operatorToken}` }
    });
    expect(res.status).toBe(403);
  });

  it('should filter logs by actionType', async () => {
    const res = await app.request('/api/v1/audit?actionType=created', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const body = await res.json();
    expect(body.data).toHaveLength(1);
    expect(body.data[0].actionType).toBe('created');
  });

  it('should filter logs by actorName/Id', async () => {
    const res = await app.request('/api/v1/audit?actorId=System Admin', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const body = await res.json();
    expect(body.data).toHaveLength(2);
    expect(body.data.every((log: any) => log.actorName === 'System Admin')).toBe(true);
  });

  it('should filter logs by date range', async () => {
    const res = await app.request('/api/v1/audit?dateFrom=2024-01-02&dateTo=2024-01-02', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const body = await res.json();
    expect(body.data).toHaveLength(1);
    expect(body.data[0].actionType).toBe('updated');
  });

  it('should handle pagination', async () => {
    const res = await app.request('/api/v1/audit?limit=2&page=1', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const body = await res.json();
    expect(body.data).toHaveLength(2);
    expect(body.meta.total).toBe(3);
    expect(body.meta.page).toBe(1);
    expect(body.meta.limit).toBe(2);

    const res2 = await app.request('/api/v1/audit?limit=2&page=2', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const body2 = await res2.json();
    expect(body2.data).toHaveLength(1);
    expect(body2.meta.page).toBe(2);
  });

  it('should cover dateTo with ISO string and default limit', async () => {
    // Hits line 52: dateTo.includes('T')
    const res = await app.request('/api/v1/audit?dateTo=2024-01-02T23:59:59.999Z', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.data).toHaveLength(2);

    // Hits line 36: options.limit fallback
    const res2 = await app.request('/api/v1/audit', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    expect(res2.status).toBe(200);
  });

  it('should return empty result for non-matching actorId', async () => {
    const res = await app.request('/api/v1/audit?actorId=NonExistent', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const body = await res.json();
    expect(body.data).toHaveLength(0);
    expect(body.meta.total).toBe(0);
  });
});
