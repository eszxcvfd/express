import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { db, bootstrap } from '../../src/db';
import { 
  createFromPlan, 
  listRequests, 
  getRequestDetail, 
  approveRequest, 
  rejectRequest 
} from '../../src/services/import-request.service';
import { 
  importPlans, 
  importRequests,
  importPlanItems, 
  statusHistory, 
  users, 
  warehouses, 
  suppliers, 
  products,
  purchaseOrders,
  purchaseOrderItems
} from '../../src/db/schema';
import { eq, desc } from 'drizzle-orm';

describe('ImportRequestService', () => {
  let testUserId: string;
  let directorId: string;
  const testWarehouseId = 'wh-test-req-001';
  const testSupplierId = 'sup-test-req-001';
  const testProductId = 'prod-test-req-001';

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = '';
    await bootstrap();
  });

  beforeEach(async () => {
    await db.delete(statusHistory);
    await db.delete(purchaseOrderItems);
    await db.delete(purchaseOrders);
    await db.delete(importRequests);
    await db.delete(importPlanItems);
    await db.delete(importPlans);
    await db.delete(products);
    await db.delete(suppliers);
    await db.delete(warehouses);
    await db.delete(users);

    const [user] = await db.insert(users).values({
      username: 'accounting1',
      passwordHash: 'hash',
      fullName: 'Accounting Staff 1',
      employeeCode: 'AS001',
      role: 'accounting_staff'
    }).returning();
    testUserId = user.id;

    const [dir] = await db.insert(users).values({
      username: 'director1',
      passwordHash: 'hash',
      fullName: 'Warehouse Director 1',
      employeeCode: 'WD001',
      role: 'warehouse_director'
    }).returning();
    directorId = dir.id;

    await db.insert(warehouses).values({
      id: testWarehouseId,
      name: 'Test Warehouse',
      code: 'TW001',
    });

    await db.insert(suppliers).values({
      id: testSupplierId,
      name: 'Test Supplier',
    });

    await db.insert(products).values({
      id: testProductId,
      name: 'Test Product',
      sku: 'SKU-001',
      category: 'Test Category',
      unit: 'cái',
      price: 10000,
    });
  });

  describe('createFromPlan', () => {
    it('should create import request from approved plan', async () => {
      const [plan] = await db.insert(importPlans).values({
        planCode: 'KH-202605-0001',
        qualityStaffId: testUserId, // In tests we just use any user
        warehouseId: testWarehouseId,
        expectedDate: new Date(),
        status: 'ACCOUNTING_APPROVED',
      }).returning();

      const request = await createFromPlan(plan.id, testUserId);
      
      expect(request.requestCode).toMatch(/^YC-\d{6}-\d{4}$/);
      expect(request.status).toBe('PENDING_WAREHOUSE_DIRECTOR');
      expect(request.planId).toBe(plan.id);

      const logs = await db.select().from(statusHistory).where(eq(statusHistory.entityId, request.id));
      expect(logs.some(l => l.action === 'CREATE' && l.toStatus === 'PENDING_WAREHOUSE_DIRECTOR')).toBe(true);
    });

    it('should throw 409 if request already exists for plan', async () => {
      const [plan] = await db.insert(importPlans).values({
        planCode: 'KH-202605-0002',
        qualityStaffId: testUserId,
        warehouseId: testWarehouseId,
        expectedDate: new Date(),
        status: 'ACCOUNTING_APPROVED',
      }).returning();

      await createFromPlan(plan.id, testUserId);
      
      await expect(createFromPlan(plan.id, testUserId)).rejects.toMatchObject({
        error: { code: 'ALREADY_EXISTS', status: 409 }
      });
    });
  });

  describe('listRequests', () => {
    it('should list requests with joined plan code', async () => {
      const [plan] = await db.insert(importPlans).values({
        planCode: 'KH-001',
        qualityStaffId: testUserId,
        warehouseId: testWarehouseId,
        expectedDate: new Date(),
        status: 'ACCOUNTING_APPROVED',
      }).returning();

      await db.insert(importRequests).values({
        requestCode: 'YC-001',
        planId: plan.id,
        status: 'PENDING_WAREHOUSE_DIRECTOR',
      });

      const result = await listRequests({ limit: 10, offset: 0 });
      expect(result.requests.length).toBe(1);
      expect(result.requests[0].requestCode).toBe('YC-001');
      expect(result.requests[0].planCode).toBe('KH-001');
    });
  });

  describe('approveRequest', () => {
    it('should update status to WAREHOUSE_DIRECTOR_APPROVED', async () => {
      const [plan] = await db.insert(importPlans).values({
        planCode: 'KH-001',
        qualityStaffId: testUserId,
        warehouseId: testWarehouseId,
        expectedDate: new Date(),
        status: 'ACCOUNTING_APPROVED',
      }).returning();

      await db.insert(importPlanItems).values({
        planId: plan.id,
        productId: testProductId,
        supplierId: testSupplierId,
        quantity: 10,
        expectedPrice: 10000,
      });

      const [request] = await db.insert(importRequests).values({
        requestCode: 'YC-001',
        planId: plan.id,
        status: 'PENDING_WAREHOUSE_DIRECTOR',
      }).returning();

      const { request: updated, order } = await approveRequest(request.id, directorId);
      expect(updated.status).toBe('WAREHOUSE_DIRECTOR_APPROVED');
      expect(updated.warehouseDirectorActorId).toBe(directorId);
      expect(order).toBeDefined();
      expect(order.requestId).toBe(request.id);

      const logs = await db.select().from(statusHistory).where(eq(statusHistory.entityId, request.id)).orderBy(desc(statusHistory.createdAt));
      expect(logs[0].action).toBe('APPROVE');
      expect(logs[0].toStatus).toBe('WAREHOUSE_DIRECTOR_APPROVED');
    });
  });

  describe('rejectRequest', () => {
    it('should update status to WAREHOUSE_DIRECTOR_REJECTED with reason', async () => {
      const [plan] = await db.insert(importPlans).values({
        planCode: 'KH-001',
        qualityStaffId: testUserId,
        warehouseId: testWarehouseId,
        expectedDate: new Date(),
        status: 'ACCOUNTING_APPROVED',
      }).returning();

      const [request] = await db.insert(importRequests).values({
        requestCode: 'YC-001',
        planId: plan.id,
        status: 'PENDING_WAREHOUSE_DIRECTOR',
      }).returning();

      const reason = 'Lý do từ chối mẫu';
      const updated = await rejectRequest(request.id, directorId, reason);
      expect(updated.status).toBe('WAREHOUSE_DIRECTOR_REJECTED');
      expect(updated.warehouseDirectorNote).toBe(reason);

      const logs = await db.select().from(statusHistory).where(eq(statusHistory.entityId, request.id)).orderBy(desc(statusHistory.createdAt));
      expect(logs[0].action).toBe('REJECT');
      expect(logs[0].reason).toBe(reason);
    });

    it('should throw 400 if reason is too short', async () => {
      const [plan] = await db.insert(importPlans).values({
        planCode: 'KH-001',
        qualityStaffId: testUserId,
        warehouseId: testWarehouseId,
        expectedDate: new Date(),
        status: 'ACCOUNTING_APPROVED',
      }).returning();

      const [request] = await db.insert(importRequests).values({
        requestCode: 'YC-001',
        planId: plan.id,
        status: 'PENDING_WAREHOUSE_DIRECTOR',
      }).returning();

      await expect(rejectRequest(request.id, directorId, 'No')).rejects.toMatchObject({
        error: { status: 400 }
      });
    });
  });
});
