import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { db, bootstrap } from '../../src/db';
import { logStatusChange } from '../../src/services/status-history.service';
import { statusHistory, users } from '../../src/db/schema';
import { eq } from 'drizzle-orm';
import { v4 as uuidv4 } from 'uuid';

describe('StatusHistoryService', () => {
  let testUserId: string;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = '';
    await bootstrap();
  });

  beforeEach(async () => {
    await db.delete(statusHistory);
    await db.delete(users);

    const [user] = await db.insert(users).values({
      username: 'testactor',
      passwordHash: 'hash',
      fullName: 'Test Actor',
      employeeCode: 'ACTOR001',
      role: 'quality_management_staff'
    }).returning();
    testUserId = user.id;
  });

  it('should log a status change successfully', async () => {
    const entityId = uuidv4();
    
    await logStatusChange(db, {
      entityType: 'import_plan',
      entityId,
      actorId: testUserId,
      actorRole: 'quality_management_staff',
      action: 'submit',
      fromStatus: 'DRAFT',
      toStatus: 'PENDING_ACCOUNTING',
      reason: 'Kế hoạch nhập hàng tháng 5'
    });
    
    const logs = await db.select().from(statusHistory).where(eq(statusHistory.entityId, entityId));
    expect(logs.length).toBe(1);
    expect(logs[0].entityType).toBe('import_plan');
    expect(logs[0].fromStatus).toBe('DRAFT');
    expect(logs[0].toStatus).toBe('PENDING_ACCOUNTING');
    expect(logs[0].actorId).toBe(testUserId);
    expect(logs[0].reason).toBe('Kế hoạch nhập hàng tháng 5');
  });

  it('should log a status change with null actor (system action)', async () => {
    const entityId = uuidv4();
    
    await logStatusChange(db, {
      entityType: 'purchase_order',
      entityId,
      actorId: null,
      actorRole: null,
      action: 'auto_send',
      fromStatus: 'WAITING_PERIOD',
      toStatus: 'SENT_TO_SUPPLIER'
    });
    
    const logs = await db.select().from(statusHistory).where(eq(statusHistory.entityId, entityId));
    expect(logs.length).toBe(1);
    expect(logs[0].actorId).toBeNull();
    expect(logs[0].action).toBe('auto_send');
  });

  it('should log a status change with null fromStatus (initial state)', async () => {
    const entityId = uuidv4();
    
    await logStatusChange(db, {
      entityType: 'import_plan',
      entityId,
      actorId: testUserId,
      actorRole: 'quality_management_staff',
      action: 'create',
      fromStatus: null,
      toStatus: 'DRAFT'
    });
    
    const logs = await db.select().from(statusHistory).where(eq(statusHistory.entityId, entityId));
    expect(logs.length).toBe(1);
    expect(logs[0].fromStatus).toBeNull();
    expect(logs[0].toStatus).toBe('DRAFT');
  });
});
