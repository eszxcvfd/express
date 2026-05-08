import { describe, it, expect, beforeAll } from 'vitest';
import app from '../../src/index';
import { db, bootstrap } from '../../src/db';
import { statusHistory, users, importPlans, warehouses } from '../../src/db/schema';
import { signAccessToken } from '../../src/lib/jwt';
import { redis } from '../../src/lib/redis';
import { v4 as uuidv4 } from 'uuid';

describe('Status History Route Integration', () => {
  let token: string;
  let testUser: any;
  let testPlan: any;

  beforeAll(async () => {
    await bootstrap();

    [testUser] = await db.insert(users).values({
      username: `u-${uuidv4().substring(0, 8)}`,
      employeeCode: `E-${uuidv4().substring(0, 8)}`,
      email: `t-${uuidv4().substring(0, 8)}@test.com`,
      fullName: 'Test User',
      passwordHash: 'hash',
      role: 'warehouse_director'
    }).returning();

    token = await signAccessToken(testUser.id, testUser.username, testUser.fullName, testUser.role);
    await redis.set(`session:active:${testUser.id}`, '1', { ex: 3600 });

    const [wh] = await db.insert(warehouses).values({
      id: uuidv4().substring(0, 8),
      name: 'Test WH',
      code: `C-${uuidv4().substring(0, 8)}`
    }).returning();

    [testPlan] = await db.insert(importPlans).values({
      planCode: `P-${uuidv4().substring(0, 8)}`,
      warehouseId: wh.id,
      qualityStaffId: testUser.id,
      status: 'DRAFT',
      expectedDate: new Date()
    }).returning();

    // Insert some history
    await db.insert(statusHistory).values([
      {
        entityType: 'import_plan',
        entityId: testPlan.id,
        action: 'CREATE',
        fromStatus: null,
        toStatus: 'DRAFT',
        actorId: testUser.id,
        actorRole: 'warehouse_staff',
        createdAt: new Date(Date.now() - 10000)
      },
      {
        entityType: 'import_plan',
        entityId: testPlan.id,
        action: 'SUBMIT',
        fromStatus: 'DRAFT',
        toStatus: 'PENDING_ACCOUNTING',
        actorId: testUser.id,
        actorRole: 'warehouse_staff',
        createdAt: new Date()
      }
    ]);
  });

  it('should return 401 if not authenticated', async () => {
    const res = await app.request(`/api/v1/status-history?entityType=import_plan&entityId=${testPlan.id}`);
    expect(res.status).toBe(401);
  });

  it('should return 400 for invalid entityType', async () => {
    const res = await app.request(`/api/v1/status-history?entityType=invalid&entityId=${testPlan.id}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status).toBe(400);
    const body = await res.json();
    // Zod validator might return errors in a different structure
    const errorMsg = body.message || (body.error && body.error.message) || JSON.stringify(body);
    expect(errorMsg).toContain('Loại thực thể không hợp lệ');
  });

  it('should return 200 with history ordered by date ASC', async () => {
    const res = await app.request(`/api/v1/status-history?entityType=import_plan&entityId=${testPlan.id}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.data.history).toHaveLength(2);
    expect(body.data.history[0].toStatus).toBe('DRAFT');
    expect(body.data.history[1].toStatus).toBe('PENDING_ACCOUNTING');
    expect(body.data.history[0].actorName).toBe('Test User');
  });

  it('should return 200 with empty array for unknown entityId', async () => {
    const res = await app.request(`/api/v1/status-history?entityType=import_plan&entityId=${uuidv4()}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data.history).toHaveLength(0);
  });
});
