import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { db, bootstrap } from '../../src/db';
import * as purchaseOrderService from '../../src/services/purchase-order.service';
import { 
  purchaseOrders, 
  suppliers, 
  importRequests, 
  importPlans, 
  warehouses,
  users
} from '../../src/db/schema';
import { eq } from 'drizzle-orm';

describe('Purchase Order Service: Response & Cancel', () => {
  let testUser: any;
  let testSupplier: any;
  let testWarehouse: any;

  beforeAll(async () => {
    await bootstrap();
    
    // Seed essential data
    [testUser] = await db.insert(users).values({
      username: `user-${Math.random()}`,
      employeeCode: `EMP-${Math.random()}`,
      email: 'accountant@test.com',
      fullName: 'Test Accountant',
      passwordHash: 'hash',
      role: 'accounting_staff'
    }).returning();

    [testSupplier] = await db.insert(suppliers).values({
      id: 'SUP-001',
      name: 'Test Supplier',
      contactName: 'John',
      email: 'john@test.com'
    }).returning();

    [testWarehouse] = await db.insert(warehouses).values({
      id: 'WH-001',
      name: 'Test Warehouse',
      code: 'WH001',
      location: 'Test Loc'
    }).returning();
  });

  async function createOrder(status: string) {
    const [plan] = await db.insert(importPlans).values({
      planCode: `PLAN-${Math.random()}`,
      warehouseId: testWarehouse.id,
      qualityStaffId: testUser.id,
      status: 'ACCOUNTING_APPROVED',
      expectedDate: new Date()
    }).returning();

    const [request] = await db.insert(importRequests).values({
      requestCode: `REQ-${Math.random()}`,
      planId: plan.id,
      status: 'WAREHOUSE_DIRECTOR_APPROVED',
      createdById: testUser.id
    }).returning();

    const [order] = await db.insert(purchaseOrders).values({
      orderCode: `PO-${Math.random()}`,
      requestId: request.id,
      supplierId: testSupplier.id,
      warehouseId: testWarehouse.id,
      status
    }).returning();

    return order;
  }

  describe('recordResponse', () => {
    it('should record response with hasStock=true', async () => {
      const order = await createOrder('SENT_TO_SUPPLIER');
      
      const result = await db.transaction(async (trx) => {
        return await purchaseOrderService.recordResponse(trx, order.id, testUser.id, {
          hasStock: true,
          responseNote: 'Ready to ship'
        });
      });

      expect(result.order.status).toBe('SUPPLIER_CONFIRMED_AVAILABLE');
      expect(result.response.hasStock).toBe(true);
      expect(result.response.responseNote).toBe('Ready to ship');
    });

    it('should record response with hasStock=false', async () => {
      const order = await createOrder('SENT_TO_SUPPLIER');
      
      const result = await db.transaction(async (trx) => {
        return await purchaseOrderService.recordResponse(trx, order.id, testUser.id, {
          hasStock: false,
          responseNote: 'Out of stock'
        });
      });

      expect(result.order.status).toBe('SUPPLIER_CONFIRMED_UNAVAILABLE');
      expect(result.response.hasStock).toBe(false);
    });

    it('should throw 400 if order is not SENT_TO_SUPPLIER', async () => {
      const order = await createOrder('WAITING_PERIOD');
      
      await expect(db.transaction(async (trx) => {
        await purchaseOrderService.recordResponse(trx, order.id, testUser.id, { hasStock: true });
      })).rejects.toMatchObject({
        error: { code: 'BAD_REQUEST', message: 'Đơn hàng chưa được gửi cho nhà cung cấp' }
      });
    });

    it('should throw 409 if response already exists', async () => {
      const order = await createOrder('SENT_TO_SUPPLIER');
      
      await db.transaction(async (trx) => {
        await purchaseOrderService.recordResponse(trx, order.id, testUser.id, { hasStock: true });
      });

      // Try again
      await expect(db.transaction(async (trx) => {
        await purchaseOrderService.recordResponse(trx, order.id, testUser.id, { hasStock: true });
      })).rejects.toMatchObject({
        error: { code: 'CONFLICT', message: 'Phản hồi đã được ghi nhận' }
      });
    });
  });

  describe('cancelOrder', () => {
    it('should cancel order if NCC confirmed unavailable', async () => {
      const order = await createOrder('SUPPLIER_CONFIRMED_UNAVAILABLE');
      
      const updatedOrder = await db.transaction(async (trx) => {
        return await purchaseOrderService.cancelOrder(trx, order.id, testUser.id, 'No stock available anywhere');
      });

      expect(updatedOrder.status).toBe('CANCELLED');
      expect(updatedOrder.cancelReason).toBe('No stock available anywhere');
      expect(updatedOrder.cancelledAt).toBeDefined();
    });

    it('should throw 400 if cancelling on wrong status', async () => {
      const order = await createOrder('SENT_TO_SUPPLIER');
      
      await expect(db.transaction(async (trx) => {
        await purchaseOrderService.cancelOrder(trx, order.id, testUser.id, 'Some reason');
      })).rejects.toMatchObject({
        error: { code: 'BAD_REQUEST', message: 'Chỉ có thể hủy đơn hàng khi NCC không có hàng' }
      });
    });

    it('should throw 400 if reason is too short', async () => {
      const order = await createOrder('SUPPLIER_CONFIRMED_UNAVAILABLE');
      
      await expect(db.transaction(async (trx) => {
        await purchaseOrderService.cancelOrder(trx, order.id, testUser.id, 'Fail');
      })).rejects.toMatchObject({
        error: { code: 'BAD_REQUEST', message: 'Lý do hủy đơn hàng phải có ít nhất 5 ký tự' }
      });
    });
  });
});
