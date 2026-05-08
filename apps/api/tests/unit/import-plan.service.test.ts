import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { db, bootstrap } from '../../src/db';
import { createPlan, submitPlan, listPlans, getPlanDetail } from '../../src/services/import-plan.service';
import { 
  importPlans, 
  importPlanItems, 
  statusHistory, 
  users, 
  warehouses, 
  suppliers, 
  products, 
  supplierProducts 
} from '../../src/db/schema';
import { eq, desc } from 'drizzle-orm';

describe('ImportPlanService', () => {
  let testUserId: string;
  let otherUserId: string;
  const testWarehouseId = 'wh-test-001';
  const testSupplierId = 'sup-test-001';
  const testProductId = 'prod-test-001';

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = '';
    await bootstrap();
  });

  beforeEach(async () => {
    // Clear tables
    await db.delete(statusHistory);
    await db.delete(importPlanItems);
    await db.delete(importPlans);
    await db.delete(supplierProducts);
    await db.delete(products);
    await db.delete(suppliers);
    await db.delete(warehouses);
    await db.delete(users);

    // Seed necessary data
    const [user] = await db.insert(users).values({
      username: 'quality1',
      passwordHash: 'hash',
      fullName: 'Quality Staff 1',
      employeeCode: 'QS001',
      role: 'quality_management_staff'
    }).returning();
    testUserId = user.id;

    const [other] = await db.insert(users).values({
      username: 'quality2',
      passwordHash: 'hash',
      fullName: 'Quality Staff 2',
      employeeCode: 'QS002',
      role: 'quality_management_staff'
    }).returning();
    otherUserId = other.id;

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

    await db.insert(supplierProducts).values({
      supplierId: testSupplierId,
      productId: testProductId,
      priceAtSupplier: 9000,
      leadTimeDays: 3,
      isActive: true,
    });
  });

  describe('createPlan', () => {
    it('should create a plan successfully with valid items', async () => {
      const input = {
        warehouseId: testWarehouseId,
        expectedDate: '2026-06-01',
        periodNote: 'Test Plan',
        items: [
          {
            productId: testProductId,
            supplierId: testSupplierId,
            quantity: 50,
            expectedPrice: 9500,
            notes: 'Ghi chú test'
          }
        ]
      };

      const plan = await createPlan(testUserId, input);

      expect(plan.planCode).toMatch(/^KH-\d{6}-\d{4}$/);
      expect(plan.status).toBe('DRAFT');
      expect(plan.qualityStaffId).toBe(testUserId);

      const items = await db.select().from(importPlanItems).where(eq(importPlanItems.planId, plan.id));
      expect(items.length).toBe(1);
      expect(items[0].productId).toBe(testProductId);
      expect(items[0].quantity).toBe(50);

      const logs = await db.select().from(statusHistory).where(eq(statusHistory.entityId, plan.id));
      expect(logs.length).toBe(1);
      expect(logs[0].action).toBe('CREATE');
      expect(logs[0].toStatus).toBe('DRAFT');
    });

    it('should throw 422 if product is not linked to supplier', async () => {
      const input = {
        warehouseId: testWarehouseId,
        expectedDate: '2026-06-01',
        items: [
          {
            productId: 'unknown-prod',
            supplierId: testSupplierId,
            quantity: 10,
            expectedPrice: 1000,
          }
        ]
      };

      await expect(createPlan(testUserId, input)).rejects.toMatchObject({
        error: { code: 'INVALID_SUPPLIER_PRODUCT', status: 422 }
      });
    });
  });

  describe('submitPlan', () => {
    it('should submit DRAFT plan to PENDING_ACCOUNTING', async () => {
      const [plan] = await db.insert(importPlans).values({
        planCode: 'KH-202605-0001',
        qualityStaffId: testUserId,
        warehouseId: testWarehouseId,
        expectedDate: new Date(),
        status: 'DRAFT',
      }).returning();

      const updated = await submitPlan(plan.id, testUserId);
      expect(updated.status).toBe('PENDING_ACCOUNTING');

      const logs = await db.select().from(statusHistory).where(eq(statusHistory.entityId, plan.id)).orderBy(desc(statusHistory.createdAt));
      // First is CREATE (if we use service), but here we manually inserted, so only SUBMIT
      expect(logs.some(l => l.action === 'SUBMIT' && l.toStatus === 'PENDING_ACCOUNTING')).toBe(true);
    });

    it('should throw 403 if submitted by non-owner', async () => {
      const [plan] = await db.insert(importPlans).values({
        planCode: 'KH-202605-0002',
        qualityStaffId: testUserId,
        warehouseId: testWarehouseId,
        expectedDate: new Date(),
        status: 'DRAFT',
      }).returning();

      await expect(submitPlan(plan.id, otherUserId)).rejects.toMatchObject({
        error: { code: 'FORBIDDEN', status: 403 }
      });
    });

    it('should throw 400 if plan is not in DRAFT', async () => {
      const [plan] = await db.insert(importPlans).values({
        planCode: 'KH-202605-0003',
        qualityStaffId: testUserId,
        warehouseId: testWarehouseId,
        expectedDate: new Date(),
        status: 'PENDING_ACCOUNTING',
      }).returning();

      await expect(submitPlan(plan.id, testUserId)).rejects.toMatchObject({
        error: { code: 'BAD_REQUEST', status: 400 }
      });
    });
  });

  describe('listPlans', () => {
    beforeEach(async () => {
      await db.insert(importPlans).values([
        {
          planCode: 'KH-001',
          qualityStaffId: testUserId,
          warehouseId: testWarehouseId,
          expectedDate: new Date(),
          status: 'DRAFT',
        },
        {
          planCode: 'KH-002',
          qualityStaffId: otherUserId,
          warehouseId: testWarehouseId,
          expectedDate: new Date(),
          status: 'PENDING_ACCOUNTING',
        }
      ]);
    });

    it('should return only own plans for quality_management_staff', async () => {
      const result = await listPlans({ limit: 10, offset: 0 }, testUserId, 'quality_management_staff');
      expect(result.plans.length).toBe(1);
      expect(result.plans[0].planCode).toBe('KH-001');
      expect(result.total).toBe(1);
    });

    it('should return all plans for accounting_staff', async () => {
      const result = await listPlans({ limit: 10, offset: 0 }, testUserId, 'accounting_staff');
      expect(result.plans.length).toBe(2);
      expect(result.total).toBe(2);
    });
  });

  describe('getPlanDetail', () => {
    it('should return plan with joined item details', async () => {
      const [plan] = await db.insert(importPlans).values({
        planCode: 'KH-DETAIL',
        qualityStaffId: testUserId,
        warehouseId: testWarehouseId,
        expectedDate: new Date(),
        status: 'DRAFT',
      }).returning();

      await db.insert(importPlanItems).values({
        planId: plan.id,
        productId: testProductId,
        supplierId: testSupplierId,
        quantity: 100,
        expectedPrice: 9000,
      });

      const detail = await getPlanDetail(plan.id);
      expect(detail.plan.planCode).toBe('KH-DETAIL');
      expect(detail.items.length).toBe(1);
      expect(detail.items[0].productName).toBe('Test Product');
      expect(detail.items[0].supplierName).toBe('Test Supplier');
    });
  });
});

