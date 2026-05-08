import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';
import app from '../../src/index';
import { db, bootstrap } from '../../src/db';
import { 
  importPlans, 
  importPlanItems, 
  statusHistory, 
  users, 
  warehouses, 
  suppliers, 
  products, 
  supplierProducts,
  importRequests
} from '../../src/db/schema';
import { signAccessToken, verifyToken, isBlocklisted } from '../../src/lib/jwt';
import { redis } from '../../src/lib/redis';
import { eq } from 'drizzle-orm';

describe('Import Plans Route Integration', { timeout: 60000, hookTimeout: 60000 }, () => {
  let qualityStaffToken: string;
  let accountingStaffToken: string;
  let qualityStaffId: string;
  let accountingStaffId: string;
  const testWarehouseId = 'wh-route-001';
  const testSupplierId = 'sup-route-001';
  const testProductId = 'prod-route-001';

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = '';
    process.env.JWT_PRIVATE_KEY_PATH = 'certs/private.pem';
    process.env.JWT_PUBLIC_KEY_PATH = 'certs/public.pem';
    process.env.UPSTASH_REDIS_REST_URL = 'dummy';
    process.env.UPSTASH_REDIS_REST_TOKEN = 'dummy';
    await bootstrap();
  });

  beforeEach(async () => {
    await db.delete(statusHistory);
    await db.delete(importRequests);
    await db.delete(importPlanItems);
    await db.delete(importPlans);
    await db.delete(supplierProducts);
    await db.delete(products);
    await db.delete(suppliers);
    await db.delete(warehouses);
    await db.delete(users);

    // Seed users
    const [qs] = await db.insert(users).values({
      username: 'qs_user',
      passwordHash: 'hash',
      fullName: 'Quality Staff',
      employeeCode: 'QS_001',
      role: 'quality_management_staff'
    }).returning();
    qualityStaffId = qs.id;

    const [as] = await db.insert(users).values({
      username: 'as_user',
      passwordHash: 'hash',
      fullName: 'Accounting Staff',
      employeeCode: 'AS_001',
      role: 'accounting_staff'
    }).returning();
    accountingStaffId = as.id;

    // Seed master data
    await db.insert(warehouses).values({ id: testWarehouseId, name: 'WH', code: 'WH1' });
    await db.insert(suppliers).values({ id: testSupplierId, name: 'SUP' });
    await db.insert(products).values({ id: testProductId, name: 'PROD', sku: 'S1', category: 'C', unit: 'U', price: 100 });
    await db.insert(supplierProducts).values({ supplierId: testSupplierId, productId: testProductId, isActive: true });

    // Generate tokens
    qualityStaffToken = await signAccessToken(qualityStaffId, 'qs_user', 'Quality Staff', 'quality_management_staff');
    accountingStaffToken = await signAccessToken(accountingStaffId, 'as_user', 'Accounting Staff', 'accounting_staff');

    // Seed Redis sessions
    await redis.set(`session:active:${qualityStaffId}`, '1');
    await redis.set(`session:active:${accountingStaffId}`, '1');
  });

  describe('POST /api/v1/import-plans', () => {
    it('should create plan for QUALITY_STAFF', async () => {
      const res = await app.request('/api/v1/import-plans', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${qualityStaffToken}`
        },
        body: JSON.stringify({
          warehouseId: testWarehouseId,
          expectedDate: '2026-12-31',
          items: [{ productId: testProductId, supplierId: testSupplierId, quantity: 10, expectedPrice: 90 }]
        })
      });

      expect(res.status).toBe(201);
      const body = await res.json();
      expect(body.ok).toBe(true);
      expect(body.data.plan.planCode).toBeDefined();
    });

    it('should return 403 for ACCOUNTING_STAFF', async () => {
      const res = await app.request('/api/v1/import-plans', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accountingStaffToken}`
        },
        body: JSON.stringify({
          warehouseId: testWarehouseId,
          expectedDate: '2026-12-31',
          items: [{ productId: testProductId, supplierId: testSupplierId, quantity: 10, expectedPrice: 90 }]
        })
      });

      expect(res.status).toBe(403);
    });
  });

  describe('GET /api/v1/import-plans', () => {
    it('should return paginated list', async () => {
      // Seed a plan
      await db.insert(importPlans).values({
        planCode: 'KH-1',
        qualityStaffId: qualityStaffId,
        warehouseId: testWarehouseId,
        expectedDate: new Date(),
        status: 'DRAFT'
      });

      const res = await app.request('/api/v1/import-plans?limit=10&offset=0', {
        headers: { 'Authorization': `Bearer ${qualityStaffToken}` }
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.plans.length).toBe(1);
      expect(body.data.total).toBe(1);
    });
  });

  describe('POST /api/v1/import-plans/:id/submit', () => {
    it('should submit plan', async () => {
      const [plan] = await db.insert(importPlans).values({
        planCode: 'KH-SUBMIT',
        qualityStaffId: qualityStaffId,
        warehouseId: testWarehouseId,
        expectedDate: new Date(),
        status: 'DRAFT'
      }).returning();

      const res = await app.request(`/api/v1/import-plans/${plan.id}/submit`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${qualityStaffToken}`
        },
        body: JSON.stringify({})
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.plan.status).toBe('PENDING_ACCOUNTING');
    });
  });

  describe('POST /api/v1/import-plans/:id/approve', () => {
    it('should allow ACCOUNTING_STAFF to approve PENDING_ACCOUNTING plan', async () => {
      const [plan] = await db.insert(importPlans).values({
        planCode: 'KH-APPROVE',
        qualityStaffId: qualityStaffId,
        warehouseId: testWarehouseId,
        expectedDate: new Date(),
        status: 'PENDING_ACCOUNTING'
      }).returning();

      const res = await app.request(`/api/v1/import-plans/${plan.id}/approve`, {
        method: 'POST',
        headers: { 
          'Authorization': `Bearer ${accountingStaffToken}`
        }
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.plan.status).toBe('ACCOUNTING_APPROVED');
      expect(body.data.request).toBeDefined(); // Automatic creation of import request
      expect(body.data.request.status).toBe('PENDING_WAREHOUSE_DIRECTOR');
    });

    it('should return 403 for QUALITY_STAFF', async () => {
      const [plan] = await db.insert(importPlans).values({
        planCode: 'KH-APPROVE-403',
        qualityStaffId: qualityStaffId,
        warehouseId: testWarehouseId,
        expectedDate: new Date(),
        status: 'PENDING_ACCOUNTING'
      }).returning();

      const res = await app.request(`/api/v1/import-plans/${plan.id}/approve`, {
        method: 'POST',
        headers: { 
          'Authorization': `Bearer ${qualityStaffToken}`
        }
      });

      expect(res.status).toBe(403);
    });
  });

  describe('POST /api/v1/import-plans/:id/reject', () => {
    it('should reject with valid reason', async () => {
      const [plan] = await db.insert(importPlans).values({
        planCode: 'KH-REJECT',
        qualityStaffId: qualityStaffId,
        warehouseId: testWarehouseId,
        expectedDate: new Date(),
        status: 'PENDING_ACCOUNTING'
      }).returning();

      const res = await app.request(`/api/v1/import-plans/${plan.id}/reject`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accountingStaffToken}`
        },
        body: JSON.stringify({ reason: 'Sản phẩm không phù hợp thời điểm này' })
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.plan.status).toBe('ACCOUNTING_REJECTED');
    });

    it('should return 400 for too short reason', async () => {
      const [plan] = await db.insert(importPlans).values({
        planCode: 'KH-REJECT-SHORT',
        qualityStaffId: qualityStaffId,
        warehouseId: testWarehouseId,
        expectedDate: new Date(),
        status: 'PENDING_ACCOUNTING'
      }).returning();

      const res = await app.request(`/api/v1/import-plans/${plan.id}/reject`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accountingStaffToken}`
        },
        body: JSON.stringify({ reason: 'N/A' })
      });

      expect(res.status).toBe(400);
    });
  });
});
