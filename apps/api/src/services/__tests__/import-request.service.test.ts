import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { db, bootstrap } from '../../db';
import { 
  users, 
  warehouses, 
  suppliers, 
  products, 
  supplierProducts, 
  importPlans, 
  importPlanItems,
  importRequests,
  statusHistory,
  purchaseOrders,
  purchaseOrderItems,
} from '../../db/schema';
import * as importRequestService from '../import-request.service';
import { eq } from 'drizzle-orm';

describe('ImportRequestService', () => {
  let qualityStaffId: string;
  let warehouseId: string;
  let supplierId: string;
  let productId: string;
  let planId: string;

  beforeAll(async () => {
    await bootstrap();
  });

  beforeEach(async () => {
    // Clear tables
    await db.delete(statusHistory);
    await db.delete(purchaseOrderItems);
    await db.delete(purchaseOrders);
    await db.delete(importRequests);
    await db.delete(importPlanItems);
    await db.delete(importPlans);
    await db.delete(supplierProducts);
    await db.delete(products);
    await db.delete(suppliers);
    await db.delete(warehouses);
    await db.delete(users);

    // Seed basic data
    const [user] = await db.insert(users).values({
      username: 'test_staff',
      passwordHash: 'hash',
      fullName: 'Test Staff',
      employeeCode: 'EMP001',
      role: 'quality_management_staff',
    }).returning();
    qualityStaffId = user.id;

    warehouseId = 'WH001';
    await db.insert(warehouses).values({
      id: warehouseId,
      name: 'Warehouse 1',
      code: 'WH-001',
    });

    supplierId = 'SUP001';
    await db.insert(suppliers).values({
      id: supplierId,
      name: 'Supplier 1',
    });

    productId = 'PROD001';
    await db.insert(products).values({
      id: productId,
      name: 'Product 1',
      sku: 'SKU001',
      category: 'CAT1',
      unit: 'Cái',
      price: 100000,
    });

    await db.insert(supplierProducts).values({
      supplierId,
      productId,
      priceAtSupplier: 90000,
      isActive: true,
    });

    const [plan] = await db.insert(importPlans).values({
      planCode: 'KH-202605-0001',
      qualityStaffId,
      warehouseId,
      expectedDate: new Date(),
      status: 'ACCOUNTING_APPROVED',
    }).returning();
    planId = plan.id;

    await db.insert(importPlanItems).values({
      planId,
      productId,
      supplierId,
      quantity: 10,
      expectedPrice: 95000,
    });
  });

  describe('createFromPlan', () => {
    it('should create an import request from a plan', async () => {
      const request = await importRequestService.createFromPlan(planId, qualityStaffId);
      
      expect(request).toBeDefined();
      expect(request.planId).toBe(planId);
      expect(request.status).toBe('PENDING_WAREHOUSE_DIRECTOR');
      expect(request.requestCode).toMatch(/^YC-\d{6}-\d{4}$/);

      const history = await db.select().from(statusHistory).where(eq(statusHistory.entityId, request.id));
      expect(history.length).toBe(1);
      expect(history[0].toStatus).toBe('PENDING_WAREHOUSE_DIRECTOR');
    });

    it('should throw 409 if request already exists for the plan', async () => {
      await importRequestService.createFromPlan(planId, qualityStaffId);
      
      await expect(importRequestService.createFromPlan(planId, qualityStaffId))
        .rejects.toMatchObject({
          error: { status: 409 }
        });
    });
  });

  describe('listRequests', () => {
    it('should list import requests', async () => {
      await importRequestService.createFromPlan(planId, qualityStaffId);
      
      const { requests, total } = await importRequestService.listRequests({ limit: 10, offset: 0 });
      
      expect(total).toBe(1);
      expect(requests[0].planCode).toBe('KH-202605-0001');
    });
  });

  describe('getRequestDetail', () => {
    it('should return request detail with items', async () => {
      const created = await importRequestService.createFromPlan(planId, qualityStaffId);
      
      const detail = await importRequestService.getRequestDetail(created.id);
      
      expect(detail.id).toBe(created.id);
      expect(detail.items.length).toBe(1);
      expect(detail.items[0].productId).toBe(productId);
    });

    it('should throw 404 if request not found', async () => {
      await expect(importRequestService.getRequestDetail('00000000-0000-0000-0000-000000000000'))
        .rejects.toMatchObject({
          error: { status: 404 }
        });
    });
  });

  describe('approveRequest', () => {
    it('should approve a request', async () => {
      const created = await importRequestService.createFromPlan(planId, qualityStaffId);
      const actorId = qualityStaffId; // Should be warehouse_director in real scenario

      const { request: updated } = await importRequestService.approveRequest(created.id, actorId);
      
      expect(updated.status).toBe('WAREHOUSE_DIRECTOR_APPROVED');
      expect(updated.warehouseDirectorActorId).toBe(actorId);

      const history = await db.select().from(statusHistory).where(eq(statusHistory.entityId, created.id));
      expect(history.length).toBe(2); // CREATE + APPROVE
      expect(history[1].toStatus).toBe('WAREHOUSE_DIRECTOR_APPROVED');
    });

    it('should throw 400 if request is not in PENDING status', async () => {
      const created = await importRequestService.createFromPlan(planId, qualityStaffId);
      await importRequestService.approveRequest(created.id, qualityStaffId);
      
      await expect(importRequestService.approveRequest(created.id, qualityStaffId))
        .rejects.toMatchObject({
          error: { status: 400 }
        });
    });
  });

  describe('rejectRequest', () => {
    it('should reject a request with reason', async () => {
      const created = await importRequestService.createFromPlan(planId, qualityStaffId);
      const actorId = qualityStaffId;
      const reason = 'Lý do từ chối kiểm tra';

      const updated = await importRequestService.rejectRequest(created.id, actorId, reason);
      
      expect(updated.status).toBe('WAREHOUSE_DIRECTOR_REJECTED');
      expect(updated.warehouseDirectorNote).toBe(reason);

      const history = await db.select().from(statusHistory).where(eq(statusHistory.entityId, created.id));
      expect(history.length).toBe(2);
      expect(history[1].toStatus).toBe('WAREHOUSE_DIRECTOR_REJECTED');
      expect(history[1].reason).toBe(reason);
    });

    it('should throw 400 if reason is too short', async () => {
      const created = await importRequestService.createFromPlan(planId, qualityStaffId);
      
      await expect(importRequestService.rejectRequest(created.id, qualityStaffId, 'Ngắn'))
        .rejects.toMatchObject({
          error: { status: 400 }
        });
    });
  });
});
