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
  purchaseOrders,
  purchaseOrderItems,
  statusHistory
} from '../../db/schema';
import * as poService from '../purchase-order.service';
import { eq } from 'drizzle-orm';

describe('PurchaseOrderService', () => {
  let staffId: string;
  let warehouseId: string;
  let supplierId: string;
  let productId: string;
  let requestId: string;

  beforeAll(async () => {
    await bootstrap();
  });

  beforeEach(async () => {
    // Clear tables in reverse dependency order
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
      username: 'staff',
      passwordHash: 'hash',
      fullName: 'Staff User',
      employeeCode: 'EMP001',
      role: 'warehouse_director',
    }).returning();
    staffId = user.id;

    warehouseId = 'WH001';
    await db.insert(warehouses).values({ id: warehouseId, name: 'Warehouse 1', code: 'WH-001' });

    supplierId = 'SUP001';
    await db.insert(suppliers).values({ id: supplierId, name: 'Supplier 1' });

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
      qualityStaffId: staffId,
      warehouseId,
      expectedDate: new Date(),
      status: 'ACCOUNTING_APPROVED',
    }).returning();

    await db.insert(importPlanItems).values({
      planId: plan.id,
      productId,
      supplierId,
      quantity: 10,
      expectedPrice: 95000,
    });

    const [request] = await db.insert(importRequests).values({
      requestCode: 'YC-202605-0001',
      planId: plan.id,
      status: 'WAREHOUSE_DIRECTOR_APPROVED',
    }).returning();
    requestId = request.id;
  });

  describe('createFromRequest', () => {
    it('should create a purchase order from an import request', async () => {
      const order = await poService.createFromRequest(db, requestId, staffId);
      
      expect(order).toBeDefined();
      expect(order.requestId).toBe(requestId);
      expect(order.status).toBe('WAITING_PERIOD');
      expect(order.orderCode).toMatch(/^PO-\d{6}-\d{4}$/);

      const items = await db.select().from(purchaseOrderItems).where(eq(purchaseOrderItems.orderId, order.id));
      expect(items.length).toBe(1);
      expect(items[0].productId).toBe(productId);
      expect(items[0].unitPrice).toBe(90000); // from supplierProducts
      expect(items[0].subtotal).toBe(900000);

      const history = await db.select().from(statusHistory).where(eq(statusHistory.entityId, order.id));
      expect(history.length).toBe(1);
      expect(history[0].toStatus).toBe('WAITING_PERIOD');
    });

    it('should throw 409 if order already exists for the request', async () => {
      await poService.createFromRequest(db, requestId, staffId);
      
      await expect(poService.createFromRequest(db, requestId, staffId))
        .rejects.toMatchObject({
          error: { status: 409 }
        });
    });
  });

  describe('checkAndSendPending', () => {
    it('should transition eligible orders to SENT_TO_SUPPLIER', async () => {
      // Create an eligible order (expectedDate in past)
      await poService.createFromRequest(db, requestId, staffId);
      
      // Update plan expectedDate to past
      const [req] = await db.select().from(importRequests).where(eq(importRequests.id, requestId));
      await db.update(importPlans).set({ expectedDate: new Date(Date.now() - 3600000) }).where(eq(importPlans.id, req.planId));

      const { sent } = await poService.checkAndSendPendingOrders(db);
      expect(sent).toBe(1);

      const order = await db.query.purchaseOrders.findFirst({
        where: eq(purchaseOrders.requestId, requestId)
      });
      expect(order?.status).toBe('SENT_TO_SUPPLIER');
      expect(order?.sentAt).toBeDefined();

      const history = await db.select().from(statusHistory).where(eq(statusHistory.entityId, order?.id!));
      expect(history.find((h: any) => h.toStatus === 'SENT_TO_SUPPLIER')).toBeDefined();
    });

    it('should not transition orders with future expectedDate', async () => {
      await poService.createFromRequest(db, requestId, staffId);
      
      // Update plan expectedDate to future
      const [req] = await db.select().from(importRequests).where(eq(importRequests.id, requestId));
      await db.update(importPlans).set({ expectedDate: new Date(Date.now() + 3600000) }).where(eq(importPlans.id, req.planId));

      const { sent } = await poService.checkAndSendPendingOrders(db);
      expect(sent).toBe(0);

      const order = await db.query.purchaseOrders.findFirst({
        where: eq(purchaseOrders.requestId, requestId)
      });
      expect(order?.status).toBe('WAITING_PERIOD');
    });
  });

  describe('listOrders', () => {
    it('should list purchase orders with total count', async () => {
      await poService.createFromRequest(db, requestId, staffId);
      
      const { orders, total } = await poService.listOrders({ limit: 10, offset: 0 });
      
      expect(total).toBe(1);
      expect(orders[0].supplierName).toBe('Supplier 1');
    });
  });

  describe('getOrderDetail', () => {
    it('should return order detail with items', async () => {
      const order = await poService.createFromRequest(db, requestId, staffId);
      
      const detail = await poService.getOrderDetail(order.id);
      
      expect(detail.id).toBe(order.id);
      expect(detail.items.length).toBe(1);
      expect(detail.items[0].productName).toBe('Product 1');
    });
  });
});
