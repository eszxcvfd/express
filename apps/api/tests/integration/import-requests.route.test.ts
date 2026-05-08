import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import app from '../../src/index';
import { db, bootstrap } from '../../src/db';
import {
  importPlans,
  importPlanItems,
  importRequests,
  statusHistory,
  users,
  warehouses,
  suppliers,
  products,
  supplierProducts,
  purchaseOrders,
  purchaseOrderItems,
} from '../../src/db/schema';
import { signAccessToken } from '../../src/lib/jwt';
import { redis } from '../../src/lib/redis';

describe('Import Requests Route Integration', { timeout: 60000, hookTimeout: 60000 }, () => {
  let warehouseDirectorToken: string;
  let qualityStaffToken: string;
  let warehouseDirectorId: string;
  let qualityStaffId: string;
  let accountingStaffId: string;
  let accountingStaffToken: string;

  const testWarehouseId = 'wh-ir-001';
  const testSupplierId = 'sup-ir-001';
  const testProductId = 'prod-ir-001';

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

    // Seed users
    const [wd] = await db.insert(users).values({
      username: 'wd_user',
      passwordHash: 'hash',
      fullName: 'Warehouse Director',
      employeeCode: 'WD_001',
      role: 'warehouse_director',
    }).returning();
    warehouseDirectorId = wd.id;

    const [qs] = await db.insert(users).values({
      username: 'qs_user',
      passwordHash: 'hash',
      fullName: 'Quality Staff',
      employeeCode: 'QS_001',
      role: 'quality_management_staff',
    }).returning();
    qualityStaffId = qs.id;

    const [as] = await db.insert(users).values({
      username: 'as_user',
      passwordHash: 'hash',
      fullName: 'Accounting Staff',
      employeeCode: 'AS_001',
      role: 'accounting_staff',
    }).returning();
    accountingStaffId = as.id;

    // Seed master data
    await db.insert(warehouses).values({ id: testWarehouseId, name: 'WH', code: 'WH1' });
    await db.insert(suppliers).values({ id: testSupplierId, name: 'SUP' });
    await db.insert(products).values({ id: testProductId, name: 'PROD', sku: 'S1', category: 'C', unit: 'U', price: 100 });
    await db.insert(supplierProducts).values({ supplierId: testSupplierId, productId: testProductId, isActive: true });

    warehouseDirectorToken = await signAccessToken(warehouseDirectorId, 'wd_user', 'Warehouse Director', 'warehouse_director');
    qualityStaffToken = await signAccessToken(qualityStaffId, 'qs_user', 'Quality Staff', 'quality_management_staff');
    accountingStaffToken = await signAccessToken(accountingStaffId, 'as_user', 'Accounting Staff', 'accounting_staff');

    await redis.set(`session:active:${warehouseDirectorId}`, '1');
    await redis.set(`session:active:${qualityStaffId}`, '1');
    await redis.set(`session:active:${accountingStaffId}`, '1');
  });

  // Helper: seed a plan + import request
  async function seedRequest(requestStatus = 'PENDING_WAREHOUSE_DIRECTOR') {
    const [plan] = await db.insert(importPlans).values({
      planCode: 'KH-IR-TEST',
      qualityStaffId,
      warehouseId: testWarehouseId,
      expectedDate: new Date('2026-12-31'),
      status: 'ACCOUNTING_APPROVED',
    }).returning();

    await db.insert(importPlanItems).values({
      planId: plan.id,
      productId: testProductId,
      supplierId: testSupplierId,
      quantity: 10,
      expectedPrice: 90,
    });

    const [request] = await db.insert(importRequests).values({
      requestCode: 'YC-202612-0001',
      planId: plan.id,
      status: requestStatus,
    }).returning();

    return { plan, request };
  }

  describe('GET /api/v1/import-requests', () => {
    it('should return list for WAREHOUSE_DIRECTOR', async () => {
      await seedRequest();
      const res = await app.request('/api/v1/import-requests', {
        headers: { 'Authorization': `Bearer ${warehouseDirectorToken}` },
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.ok).toBe(true);
      expect(body.data.requests.length).toBe(1);
      expect(body.data.total).toBe(1);
    });

    it('should return 403 for QUALITY_STAFF', async () => {
      const res = await app.request('/api/v1/import-requests', {
        headers: { 'Authorization': `Bearer ${qualityStaffToken}` },
      });
      expect(res.status).toBe(403);
    });

    it('should filter by status', async () => {
      await seedRequest('PENDING_WAREHOUSE_DIRECTOR');
      const res = await app.request('/api/v1/import-requests?status=WAREHOUSE_DIRECTOR_APPROVED', {
        headers: { 'Authorization': `Bearer ${warehouseDirectorToken}` },
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.requests.length).toBe(0);
    });
  });

  describe('GET /api/v1/import-requests/:id', () => {
    it('should return detail with items for WAREHOUSE_DIRECTOR', async () => {
      const { request } = await seedRequest();
      const res = await app.request(`/api/v1/import-requests/${request.id}`, {
        headers: { 'Authorization': `Bearer ${warehouseDirectorToken}` },
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.ok).toBe(true);
      expect(body.data.requestCode).toBe('YC-202612-0001');
      expect(body.data.items).toBeDefined();
      expect(body.data.items.length).toBe(1);
    });

    it('should return 404 for unknown id', async () => {
      const res = await app.request('/api/v1/import-requests/00000000-0000-0000-0000-000000000000', {
        headers: { 'Authorization': `Bearer ${warehouseDirectorToken}` },
      });
      expect(res.status).toBe(404);
    });
  });

  describe('POST /api/v1/import-requests/:id/approve', () => {
    it('should approve PENDING request for WAREHOUSE_DIRECTOR', async () => {
      const { request } = await seedRequest('PENDING_WAREHOUSE_DIRECTOR');
      const res = await app.request(`/api/v1/import-requests/${request.id}/approve`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${warehouseDirectorToken}` },
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.ok).toBe(true);
      expect(body.data.request.status).toBe('WAREHOUSE_DIRECTOR_APPROVED');
    });

    it('should return 403 for ACCOUNTING_STAFF', async () => {
      const { request } = await seedRequest('PENDING_WAREHOUSE_DIRECTOR');
      const res = await app.request(`/api/v1/import-requests/${request.id}/approve`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${accountingStaffToken}` },
      });
      expect(res.status).toBe(403);
    });

    it('should return 400 when approving already-approved request', async () => {
      const { request } = await seedRequest('WAREHOUSE_DIRECTOR_APPROVED');
      const res = await app.request(`/api/v1/import-requests/${request.id}/approve`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${warehouseDirectorToken}` },
      });
      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.error.message).toMatch(/chờ duyệt/);
    });
  });

  describe('POST /api/v1/import-requests/:id/reject', () => {
    it('should reject with valid reason', async () => {
      const { request } = await seedRequest('PENDING_WAREHOUSE_DIRECTOR');
      const res = await app.request(`/api/v1/import-requests/${request.id}/reject`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${warehouseDirectorToken}`,
        },
        body: JSON.stringify({ reason: 'Chưa đủ ngân sách để nhập hàng' }),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.ok).toBe(true);
      expect(body.data.status).toBe('WAREHOUSE_DIRECTOR_REJECTED');
    });

    it('should return 400 without reason', async () => {
      const { request } = await seedRequest('PENDING_WAREHOUSE_DIRECTOR');
      const res = await app.request(`/api/v1/import-requests/${request.id}/reject`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${warehouseDirectorToken}`,
        },
        body: JSON.stringify({ reason: 'N/A' }),
      });
      expect(res.status).toBe(400);
    });
  });
});
