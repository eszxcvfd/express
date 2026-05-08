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

describe('Purchase Orders Route Integration', { timeout: 60000, hookTimeout: 60000 }, () => {
  let accountingStaffToken: string;
  let qualityStaffToken: string;
  let accountingStaffId: string;
  let qualityStaffId: string;
  const testWarehouseId = 'wh-po-001';
  const testSupplierId = 'sup-po-001';
  const testProductId = 'prod-po-001';

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    await bootstrap();
  });

  beforeEach(async () => {
    await db.delete(purchaseOrderItems);
    await db.delete(supplierResponses);
    await db.delete(statusHistory);
    await db.delete(purchaseOrders);
    await db.delete(importRequests);
    await db.delete(importPlans);
    await db.delete(products);
    await db.delete(suppliers);
    await db.delete(warehouses);
    await db.delete(users);

    // Seed users
    const [as] = await db.insert(users).values({
      username: 'as_user',
      passwordHash: 'hash',
      fullName: 'Accounting Staff',
      employeeCode: 'AS_001',
      role: 'accounting_staff'
    }).returning();
    accountingStaffId = as.id;

    const [qs] = await db.insert(users).values({
      username: 'qs_user',
      passwordHash: 'hash',
      fullName: 'Quality Staff',
      employeeCode: 'QS_001',
      role: 'quality_management_staff'
    }).returning();
    qualityStaffId = qs.id;

    // Seed master data
    await db.insert(warehouses).values({ id: testWarehouseId, name: 'WH', code: 'WH1' }).onConflictDoNothing();
    await db.insert(suppliers).values({ id: testSupplierId, name: 'SUP' }).onConflictDoNothing();
    await db.insert(products).values({ id: testProductId, name: 'PROD', sku: 'S1', category: 'C', unit: 'U', price: 100 }).onConflictDoNothing();

    // Generate tokens
    accountingStaffToken = await signAccessToken(accountingStaffId, 'as_user', 'Accounting Staff', 'accounting_staff');
    qualityStaffToken = await signAccessToken(qualityStaffId, 'qs_user', 'Quality Staff', 'quality_management_staff');

    // Seed Redis sessions
    await redis.set(`session:active:${accountingStaffId}`, '1');
    await redis.set(`session:active:${qualityStaffId}`, '1');
  });

  describe('GET /api/v1/purchase-orders', () => {
    it('should return paginated list for ACCOUNTING_STAFF', async () => {
      const [plan] = await db.insert(importPlans).values({
        planCode: 'KH-001',
        warehouseId: testWarehouseId,
        expectedDate: new Date(),
        status: 'ACCOUNTING_APPROVED',
        qualityStaffId: qualityStaffId
      }).returning();

      const [request] = await db.insert(importRequests).values({
        requestCode: 'YC-001',
        planId: plan.id,
        status: 'WAREHOUSE_DIRECTOR_APPROVED'
      }).returning();

      await db.insert(purchaseOrders).values({
        orderCode: 'PO-TEST-001',
        supplierId: testSupplierId,
        requestId: request.id,
        warehouseId: testWarehouseId,
        status: 'WAITING_PERIOD'
      });

      const res = await app.request('/api/v1/purchase-orders?limit=10&offset=0', {
        headers: { 'Authorization': `Bearer ${accountingStaffToken}` }
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.orders.length).toBe(1);
      expect(body.data.total).toBe(1);
      expect(body.data.orders[0].supplierName).toBe('SUP');
    });

    it('should return 403 for QUALITY_STAFF', async () => {
      const res = await app.request('/api/v1/purchase-orders', {
        headers: { 'Authorization': `Bearer ${qualityStaffToken}` }
      });

      expect(res.status).toBe(403);
    });
  });

  describe('GET /api/v1/purchase-orders/:id', () => {
    it('should return order detail with items', async () => {
      const [plan] = await db.insert(importPlans).values({
        planCode: 'KH-DETAIL',
        warehouseId: testWarehouseId,
        expectedDate: new Date(),
        status: 'ACCOUNTING_APPROVED',
        qualityStaffId: qualityStaffId
      }).returning();

      const [request] = await db.insert(importRequests).values({
        requestCode: 'YC-DETAIL',
        planId: plan.id,
        status: 'WAREHOUSE_DIRECTOR_APPROVED'
      }).returning();

      const [order] = await db.insert(purchaseOrders).values({
        orderCode: 'PO-DETAIL',
        supplierId: testSupplierId,
        requestId: request.id,
        warehouseId: testWarehouseId,
        status: 'SENT_TO_SUPPLIER'
      }).returning();

      await db.insert(purchaseOrderItems).values({
        orderId: order.id,
        productId: testProductId,
        quantity: 5,
        unitPrice: 100,
        subtotal: 500
      });

      const res = await app.request(`/api/v1/purchase-orders/${order.id}`, {
        headers: { 'Authorization': `Bearer ${accountingStaffToken}` }
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.id).toBe(order.id);
      expect(body.data.items.length).toBe(1);
      expect(body.data.items[0].productName).toBe('PROD');
    });

    it('should return 404 for unknown id', async () => {
      const res = await app.request(`/api/v1/purchase-orders/${uuidv4()}`, {
        headers: { 'Authorization': `Bearer ${accountingStaffToken}` }
      });

      expect(res.status).toBe(404);
    });
  });

  describe('POST /api/v1/purchase-orders/:id/record-response', () => {
    it('should record response and update status for ACCOUNTING_STAFF', async () => {
      const [plan] = await db.insert(importPlans).values({
        planCode: 'KH-RESP-1',
        warehouseId: testWarehouseId,
        expectedDate: new Date(),
        status: 'ACCOUNTING_APPROVED',
        qualityStaffId: qualityStaffId
      }).returning();

      const [request] = await db.insert(importRequests).values({
        requestCode: 'YC-RESP-1',
        planId: plan.id,
        status: 'WAREHOUSE_DIRECTOR_APPROVED'
      }).returning();

      const [order] = await db.insert(purchaseOrders).values({
        orderCode: 'PO-RESP-1',
        supplierId: testSupplierId,
        requestId: request.id,
        warehouseId: testWarehouseId,
        status: 'SENT_TO_SUPPLIER'
      }).returning();

      const res = await app.request(`/api/v1/purchase-orders/${order.id}/record-response`, {
        method: 'POST',
        headers: { 
          'Authorization': `Bearer ${accountingStaffToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ hasStock: true, responseNote: 'Ok' })
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.order.status).toBe('SUPPLIER_CONFIRMED_AVAILABLE');
      expect(body.data.response.hasStock).toBe(true);
    });

    it('should return 400 when order is not in SENT_TO_SUPPLIER status', async () => {
      const [plan] = await db.insert(importPlans).values({
        planCode: 'KH-RESP-2',
        warehouseId: testWarehouseId,
        expectedDate: new Date(),
        status: 'ACCOUNTING_APPROVED',
        qualityStaffId: qualityStaffId
      }).returning();

      const [request] = await db.insert(importRequests).values({
        requestCode: 'YC-RESP-2',
        planId: plan.id,
        status: 'WAREHOUSE_DIRECTOR_APPROVED'
      }).returning();

      const [order] = await db.insert(purchaseOrders).values({
        orderCode: 'PO-RESP-2',
        supplierId: testSupplierId,
        requestId: request.id,
        warehouseId: testWarehouseId,
        status: 'CANCELLED'
      }).returning();

      const res = await app.request(`/api/v1/purchase-orders/${order.id}/record-response`, {
        method: 'POST',
        headers: { 
          'Authorization': `Bearer ${accountingStaffToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ hasStock: true })
      });

      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.error.message).toContain('không ở trạng thái có thể phản hồi');
    });


    it('should return 409 when response already exists', async () => {
      const [plan] = await db.insert(importPlans).values({
        planCode: 'KH-RESP-3',
        warehouseId: testWarehouseId,
        expectedDate: new Date(),
        status: 'ACCOUNTING_APPROVED',
        qualityStaffId: qualityStaffId
      }).returning();

      const [request] = await db.insert(importRequests).values({
        requestCode: 'YC-RESP-3',
        planId: plan.id,
        status: 'WAREHOUSE_DIRECTOR_APPROVED'
      }).returning();

      const [order] = await db.insert(purchaseOrders).values({
        orderCode: 'PO-RESP-3',
        supplierId: testSupplierId,
        requestId: request.id,
        warehouseId: testWarehouseId,
        status: 'SENT_TO_SUPPLIER'
      }).returning();

      await db.insert(supplierResponses).values({
        orderId: order.id,
        hasStock: true,
        respondedBy: accountingStaffId
      });

      const res = await app.request(`/api/v1/purchase-orders/${order.id}/record-response`, {
        method: 'POST',
        headers: { 
          'Authorization': `Bearer ${accountingStaffToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ hasStock: false })
      });

      expect(res.status).toBe(409);
    });
  });

  describe('POST /api/v1/purchase-orders/:id/cancel', () => {
    it('should cancel order for ACCOUNTING_STAFF when status is CONFIRMED_UNAVAILABLE', async () => {
      const [plan] = await db.insert(importPlans).values({
        planCode: 'KH-CANCEL-1',
        warehouseId: testWarehouseId,
        expectedDate: new Date(),
        status: 'ACCOUNTING_APPROVED',
        qualityStaffId: qualityStaffId
      }).returning();

      const [request] = await db.insert(importRequests).values({
        requestCode: 'YC-CANCEL-1',
        planId: plan.id,
        status: 'WAREHOUSE_DIRECTOR_APPROVED'
      }).returning();

      const [order] = await db.insert(purchaseOrders).values({
        orderCode: 'PO-CANCEL-1',
        supplierId: testSupplierId,
        requestId: request.id,
        warehouseId: testWarehouseId,
        status: 'SUPPLIER_CONFIRMED_UNAVAILABLE'
      }).returning();

      const res = await app.request(`/api/v1/purchase-orders/${order.id}/cancel`, {
        method: 'POST',
        headers: { 
          'Authorization': `Bearer ${accountingStaffToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ reason: 'Nhà cung cấp hết hàng lâu dài' })
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.status).toBe('CANCELLED');
      expect(body.data.cancelReason).toBe('Nhà cung cấp hết hàng lâu dài');
    });

    it('should return 400 when reason is too short', async () => {
      const [plan] = await db.insert(importPlans).values({
        planCode: 'KH-CANCEL-2',
        warehouseId: testWarehouseId,
        expectedDate: new Date(),
        status: 'ACCOUNTING_APPROVED',
        qualityStaffId: qualityStaffId
      }).returning();

      const [request] = await db.insert(importRequests).values({
        requestCode: 'YC-CANCEL-2',
        planId: plan.id,
        status: 'WAREHOUSE_DIRECTOR_APPROVED'
      }).returning();

      const [order] = await db.insert(purchaseOrders).values({
        orderCode: 'PO-CANCEL-2',
        supplierId: testSupplierId,
        requestId: request.id,
        warehouseId: testWarehouseId,
        status: 'SUPPLIER_CONFIRMED_UNAVAILABLE'
      }).returning();

      const res = await app.request(`/api/v1/purchase-orders/${order.id}/cancel`, {
        method: 'POST',
        headers: { 
          'Authorization': `Bearer ${accountingStaffToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ reason: 'Hủy' })
      });

      expect(res.status).toBe(400);
    });

    it('should return 400 when order status is not CONFIRMED_UNAVAILABLE', async () => {
      const [plan] = await db.insert(importPlans).values({
        planCode: 'KH-CANCEL-3',
        warehouseId: testWarehouseId,
        expectedDate: new Date(),
        status: 'ACCOUNTING_APPROVED',
        qualityStaffId: qualityStaffId
      }).returning();

      const [request] = await db.insert(importRequests).values({
        requestCode: 'YC-CANCEL-3',
        planId: plan.id,
        status: 'WAREHOUSE_DIRECTOR_APPROVED'
      }).returning();

      const [order] = await db.insert(purchaseOrders).values({
        orderCode: 'PO-CANCEL-3',
        supplierId: testSupplierId,
        requestId: request.id,
        warehouseId: testWarehouseId,
        status: 'SENT_TO_SUPPLIER'
      }).returning();

      const res = await app.request(`/api/v1/purchase-orders/${order.id}/cancel`, {
        method: 'POST',
        headers: { 
          'Authorization': `Bearer ${accountingStaffToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ reason: 'Lý do hủy đơn hàng' })
      });

      expect(res.status).toBe(400);
    });
  });

  describe('Admin Bypass Logic', () => {
    let adminToken: string;
    let adminId: string;

    beforeEach(async () => {
      const [admin] = await db.insert(users).values({
        username: 'admin_user',
        passwordHash: 'hash',
        fullName: 'System Admin',
        employeeCode: 'ADM_001',
        role: 'system_administrator'
      }).returning();
      adminId = admin.id;
      adminToken = await signAccessToken(adminId, 'admin_user', 'System Admin', 'system_administrator');
      await redis.set(`session:active:${adminId}`, '1');
    });

    it('should allow admin to force send a PO in WAITING_PERIOD', async () => {
      const [plan] = await db.insert(importPlans).values({
        planCode: 'KH-ADMIN-1',
        warehouseId: testWarehouseId,
        expectedDate: new Date(Date.now() + 86400000), // Future
        status: 'ACCOUNTING_APPROVED',
        qualityStaffId: qualityStaffId
      }).returning();

      const [request] = await db.insert(importRequests).values({
        requestCode: 'YC-ADMIN-1',
        planId: plan.id,
        status: 'WAREHOUSE_DIRECTOR_APPROVED'
      }).returning();

      const [order] = await db.insert(purchaseOrders).values({
        orderCode: 'PO-ADMIN-1',
        supplierId: testSupplierId,
        requestId: request.id,
        warehouseId: testWarehouseId,
        status: 'WAITING_PERIOD'
      }).returning();

      const res = await app.request(`/api/v1/purchase-orders/${order.id}/send`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${adminToken}` }
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.status).toBe('SENT_TO_SUPPLIER');
    });

    it('should allow admin to record response even if not SENT_TO_SUPPLIER', async () => {
      const [plan] = await db.insert(importPlans).values({
        planCode: 'KH-ADMIN-2',
        warehouseId: testWarehouseId,
        expectedDate: new Date(),
        status: 'ACCOUNTING_APPROVED',
        qualityStaffId: qualityStaffId
      }).returning();

      const [request] = await db.insert(importRequests).values({
        requestCode: 'YC-ADMIN-2',
        planId: plan.id,
        status: 'WAREHOUSE_DIRECTOR_APPROVED'
      }).returning();

      const [order] = await db.insert(purchaseOrders).values({
        orderCode: 'PO-ADMIN-2',
        supplierId: testSupplierId,
        requestId: request.id,
        warehouseId: testWarehouseId,
        status: 'WAITING_PERIOD'
      }).returning();

      const res = await app.request(`/api/v1/purchase-orders/${order.id}/record-response`, {
        method: 'POST',
        headers: { 
          'Authorization': `Bearer ${adminToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ hasStock: true, responseNote: 'Admin bypass' })
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.order.status).toBe('SUPPLIER_CONFIRMED_AVAILABLE');
    });

    it('should allow admin to cancel even if not CONFIRMED_UNAVAILABLE', async () => {
      const [plan] = await db.insert(importPlans).values({
        planCode: 'KH-ADMIN-3',
        warehouseId: testWarehouseId,
        expectedDate: new Date(),
        status: 'ACCOUNTING_APPROVED',
        qualityStaffId: qualityStaffId
      }).returning();

      const [request] = await db.insert(importRequests).values({
        requestCode: 'YC-ADMIN-3',
        planId: plan.id,
        status: 'WAREHOUSE_DIRECTOR_APPROVED'
      }).returning();

      const [order] = await db.insert(purchaseOrders).values({
        orderCode: 'PO-ADMIN-3',
        supplierId: testSupplierId,
        requestId: request.id,
        warehouseId: testWarehouseId,
        status: 'SENT_TO_SUPPLIER'
      }).returning();


      const res = await app.request(`/api/v1/purchase-orders/${order.id}/cancel`, {
        method: 'POST',
        headers: { 
          'Authorization': `Bearer ${adminToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ reason: 'Admin force cancel' })
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.status).toBe('CANCELLED');
    });

    it('should allow warehouse_director to record response even if WAITING_PERIOD', async () => {
      const [wd] = await db.insert(users).values({
        username: 'wd_user',
        passwordHash: 'hash',
        fullName: 'Warehouse Director',
        employeeCode: 'WD_001',
        role: 'warehouse_director'
      }).returning();
      const wdToken = await signAccessToken(wd.id, 'wd_user', 'Warehouse Director', 'warehouse_director');
      await redis.set(`session:active:${wd.id}`, '1');

      const [plan] = await db.insert(importPlans).values({
        planCode: 'KH-WD-1',
        warehouseId: testWarehouseId,
        expectedDate: new Date(),
        status: 'ACCOUNTING_APPROVED',
        qualityStaffId: qualityStaffId
      }).returning();

      const [request] = await db.insert(importRequests).values({
        requestCode: 'YC-WD-1',
        planId: plan.id,
        status: 'WAREHOUSE_DIRECTOR_APPROVED'
      }).returning();

      const [order] = await db.insert(purchaseOrders).values({
        orderCode: 'PO-WD-1',
        supplierId: testSupplierId,
        requestId: request.id,
        warehouseId: testWarehouseId,
        status: 'WAITING_PERIOD'
      }).returning();


      const res = await app.request(`/api/v1/purchase-orders/${order.id}/record-response`, {
        method: 'POST',
        headers: { 
          'Authorization': `Bearer ${wdToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ hasStock: true, responseNote: 'WD confirming early' })
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.order.status).toBe('SUPPLIER_CONFIRMED_AVAILABLE');
    });
  });
});


