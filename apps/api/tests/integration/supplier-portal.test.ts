import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import app from '../../src/index';
import { db, bootstrap } from '../../src/db';
import { 
  purchaseOrders, 
  purchaseOrderItems,
  users, 
  suppliers, 
  products, 
  warehouses,
  importRequests,
  importPlans,
  supplierResponses,
  statusHistory
} from '../../src/db/schema';
import { signAccessToken } from '../../src/lib/jwt';
import { redis } from '../../src/lib/redis';
import { v4 as uuidv4 } from 'uuid';

describe('Supplier Portal Integration', { timeout: 60000, hookTimeout: 60000 }, () => {
  let supplier1Token: string;
  let supplier2Token: string;
  let adminToken: string;
  
  let supplier1UserId: string;
  let supplier2UserId: string;
  let adminUserId: string;

  const supplier1Id = 'sup-001';
  const supplier2Id = 'sup-002';
  const testWarehouseId = 'wh-sp-001';
  const testProductId = 'prod-sp-001';

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    await bootstrap();
  });

  beforeEach(async () => {
    // Cleanup in correct dependency order
    await db.delete(supplierResponses);
    await db.delete(statusHistory);
    await db.delete(purchaseOrderItems);
    await db.delete(purchaseOrders);
    await db.delete(importRequests);
    await db.delete(importPlans);
    await db.delete(products);
    await db.delete(users);
    await db.delete(suppliers);
    await db.delete(warehouses);

    // Seed master data
    await db.insert(warehouses).values({ id: testWarehouseId, name: 'Test WH', code: 'TWH1' });
    await db.insert(suppliers).values([
      { id: supplier1Id, name: 'Supplier 1' },
      { id: supplier2Id, name: 'Supplier 2' }
    ]);
    await db.insert(products).values({ id: testProductId, name: 'Test Product', sku: 'TPS1', category: 'C1', unit: 'U1', price: 100 });

    // Seed users
    const [s1] = await db.insert(users).values({
      username: 'supplier1',
      passwordHash: 'hash',
      fullName: 'Supplier One User',
      employeeCode: 'S1_USER',
      role: 'supplier_portal',
      supplierId: supplier1Id
    }).returning();
    supplier1UserId = s1.id;

    const [s2] = await db.insert(users).values({
      username: 'supplier2',
      passwordHash: 'hash',
      fullName: 'Supplier Two User',
      employeeCode: 'S2_USER',
      role: 'supplier_portal',
      supplierId: supplier2Id
    }).returning();
    supplier2UserId = s2.id;

    const [admin] = await db.insert(users).values({
      username: 'admin',
      passwordHash: 'hash',
      fullName: 'Admin User',
      employeeCode: 'ADMIN_001',
      role: 'system_administrator'
    }).returning();
    adminUserId = admin.id;

    // Generate tokens
    supplier1Token = await signAccessToken(supplier1UserId, 'supplier1', 'Supplier One User', 'supplier_portal', supplier1Id);
    supplier2Token = await signAccessToken(supplier2UserId, 'supplier2', 'Supplier Two User', 'supplier_portal', supplier2Id);
    adminToken = await signAccessToken(adminUserId, 'admin', 'Admin User', 'system_administrator');

    // Seed Redis sessions
    await redis.set(`session:active:${supplier1UserId}`, '1');
    await redis.set(`session:active:${supplier2UserId}`, '1');
    await redis.set(`session:active:${adminUserId}`, '1');
  });

  async function createTestPO(code: string, sId: string) {
    const [plan] = await db.insert(importPlans).values({
      planCode: `PLAN-${code}`,
      qualityStaffId: adminUserId,
      warehouseId: testWarehouseId,
      expectedDate: new Date(),
      status: 'APPROVED'
    }).returning();

    const [req] = await db.insert(importRequests).values({
      requestCode: `REQ-${code}`,
      planId: plan.id,
      status: 'APPROVED'
    }).returning();

    const [order] = await db.insert(purchaseOrders).values({
      orderCode: code,
      supplierId: sId,
      requestId: req.id,
      warehouseId: plan.warehouseId,
      status: 'SENT_TO_SUPPLIER'
    }).returning();

    return order;
  }

  describe('GET /api/v1/purchase-orders (Isolation Read)', () => {
    it('should return only POs belonging to the authenticated supplier', async () => {
      // Create PO for supplier 1
      const order1 = await createTestPO('PO-S1-001', supplier1Id);

      // Create PO for supplier 2
      await createTestPO('PO-S2-001', supplier2Id);

      const res = await app.request('/api/v1/purchase-orders', {
        headers: { 'Authorization': `Bearer ${supplier1Token}` }
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.orders.length).toBe(1);
      expect(body.data.orders[0].id).toBe(order1.id);
      expect(body.data.orders[0].supplierId).toBe(supplier1Id);
    });
  });

  describe('GET /api/v1/purchase-orders/:id (Isolation Detail)', () => {
    it('should allow supplier to view their own order detail', async () => {
      const order = await createTestPO('PO-S1-DETAIL', supplier1Id);

      const res = await app.request(`/api/v1/purchase-orders/${order.id}`, {
        headers: { 'Authorization': `Bearer ${supplier1Token}` }
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.id).toBe(order.id);
    });

    it('should block supplier from viewing other supplier\'s order detail (403)', async () => {
      const order2 = await createTestPO('PO-S2-DETAIL', supplier2Id);

      const res = await app.request(`/api/v1/purchase-orders/${order2.id}`, {
        headers: { 'Authorization': `Bearer ${supplier1Token}` }
      });

      expect(res.status).toBe(403);
    });
  });

  describe('POST /api/v1/purchase-orders/:id/record-response (Isolation Respond)', () => {
    it('should allow supplier to respond to their own order', async () => {
      const order = await createTestPO('PO-S1-RESP', supplier1Id);

      const res = await app.request(`/api/v1/purchase-orders/${order.id}/record-response`, {
        method: 'POST',
        headers: { 
          'Authorization': `Bearer ${supplier1Token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ hasStock: true, responseNote: 'We have it' })
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.order.status).toBe('SUPPLIER_CONFIRMED_AVAILABLE');
    });

    it('should block supplier from responding to other supplier\'s order (403)', async () => {
      const order2 = await createTestPO('PO-S2-RESP', supplier2Id);

      const res = await app.request(`/api/v1/purchase-orders/${order2.id}/record-response`, {
        method: 'POST',
        headers: { 
          'Authorization': `Bearer ${supplier1Token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ hasStock: true })
      });

      expect(res.status).toBe(403);
    });
  });


  describe('POST /api/v1/users (Validation)', () => {
    it('should fail when creating supplier_portal user without supplierId', async () => {
      const res = await app.request('/api/v1/users', {
        method: 'POST',
        headers: { 
          'Authorization': `Bearer ${adminToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          username: 'fail_supplier',
          password: 'password123',
          fullName: 'Fail Supplier',
          employeeCode: 'FAIL_001',
          role: 'supplier_portal'
          // missing supplierId
        })
      });

      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.error.message).toContain('yêu cầu supplierId');
    });
  });

  describe('GET /api/v1/purchase-orders (Performance)', () => {
    it('should return 100+ POs in less than 200ms', async () => {
      // Seed 110 POs for supplier 1
      const planValues = [];
      for (let i = 0; i < 110; i++) {
        planValues.push({
          planCode: `PLAN-PERF-${String(i).padStart(3, '0')}`,
          qualityStaffId: adminUserId,
          warehouseId: testWarehouseId,
          expectedDate: new Date(),
          status: 'APPROVED'
        });
      }
      const createdPlans = await db.insert(importPlans).values(planValues).returning();

      const requestValues = [];
      for (let i = 0; i < 110; i++) {
        requestValues.push({
          requestCode: `REQ-PERF-${String(i).padStart(3, '0')}`,
          planId: createdPlans[i].id,
          status: 'APPROVED'
        });
      }
      const createdRequests = await db.insert(importRequests).values(requestValues).returning();

      const poValues = [];
      for (let i = 0; i < 110; i++) {
        poValues.push({
          orderCode: `PO-PERF-${String(i).padStart(3, '0')}`,
          supplierId: supplier1Id,
          requestId: createdRequests[i].id,
          warehouseId: testWarehouseId,
          status: 'SENT_TO_SUPPLIER'
        });
      }
      await db.insert(purchaseOrders).values(poValues);

      const start = Date.now();
      const res = await app.request('/api/v1/purchase-orders?limit=100', {
        headers: { 'Authorization': `Bearer ${supplier1Token}` }
      });
      const end = Date.now();

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.orders.length).toBe(100);
      expect(end - start).toBeLessThan(200);
    });
  });
});

