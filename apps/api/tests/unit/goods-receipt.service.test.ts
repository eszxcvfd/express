import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { db, bootstrap } from '../../src/db';
import { goodsReceipts, importPlans, importRequests, purchaseOrders, statusHistory, suppliers, users, warehouses } from '../../src/db/schema';
import { eq } from 'drizzle-orm';
import { startReceiving } from '../../src/services/goods-receipt.service';

describe('GoodsReceiptService - startReceiving (red)', () => {
  let qcUserId: string;
  const warehouseId = 'wh-gr-test-001';
  const supplierId = 'sup-gr-test-001';
  const poId = '11111111-1111-4111-8111-111111111111';
  const planId = '33333333-3333-4333-8333-333333333333';
  const requestId = '22222222-2222-4222-8222-222222222222';

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = '';
    await bootstrap();
  });

  beforeEach(async () => {
    await db.delete(statusHistory);
    await db.delete(goodsReceipts);
    await db.delete(purchaseOrders);
    await db.delete(importRequests);
    await db.delete(importPlans);
    await db.delete(suppliers);
    await db.delete(warehouses);
    await db.delete(users);

    const [qcUser] = await db.insert(users).values({
      username: 'qc_start_receiving',
      passwordHash: 'hash',
      fullName: 'QC Start Receiving',
      employeeCode: 'QCSR001',
      role: 'quality_management_staff',
    }).returning();
    qcUserId = qcUser.id;

    await db.insert(warehouses).values({
      id: warehouseId,
      name: 'Warehouse GR Test',
      code: 'WHGRT',
    });

    await db.insert(suppliers).values({
      id: supplierId,
      name: 'Supplier GR Test',
    });

    await db.insert(importPlans).values({
      id: planId,
      planCode: 'KH-202605-0001',
      qualityStaffId: qcUserId,
      warehouseId,
      expectedDate: new Date('2026-05-08T00:00:00.000Z'),
      status: 'ACCOUNTING_APPROVED',
    });

    await db.insert(importRequests).values({
      id: requestId,
      requestCode: 'YC-202605-0001',
      planId,
      status: 'WAREHOUSE_DIRECTOR_APPROVED',
    });

    await db.insert(purchaseOrders).values({
      id: poId,
      orderCode: 'PO-202605-0001',
      requestId,
      supplierId,
      status: 'WAITING_RECEIVING',
    });
  });

  it('creates GR in UNDER_INSPECTION with receivedAt and receiverName', async () => {
    const result = await startReceiving(db, {
      purchaseOrderId: poId,
      warehouseId,
      receivedAt: '2026-05-08T09:00:00.000Z',
      receiverName: 'Nguyen Van A',
    }, qcUserId);

    expect(result.status).toBe('UNDER_INSPECTION');
    expect(result.receiptCode).toMatch(/^GR-\d{6}-\d{4}$/);

    const saved = await db.query.goodsReceipts.findFirst({
      where: eq(goodsReceipts.purchaseOrderId, poId),
    });
    expect(saved).toBeTruthy();
    expect(saved?.status).toBe('UNDER_INSPECTION');
    expect(saved?.receiverName).toBe('Nguyen Van A');
    expect(saved?.receivedAt).toBeTruthy();
  });

  it('creates status history entry for transition to UNDER_INSPECTION', async () => {
    const result = await startReceiving(db, {
      purchaseOrderId: poId,
      warehouseId,
      receivedAt: '2026-05-08T09:30:00.000Z',
      receiverName: 'Tran Thi B',
    }, qcUserId);

    const logs = await db.select().from(statusHistory).where(eq(statusHistory.entityId, result.id));
    expect(logs.some((log) => log.toStatus === 'UNDER_INSPECTION')).toBe(true);
  });

  it('throws DUPLICATE_GR when GR already exists for PO', async () => {
    await db.insert(goodsReceipts).values({
      receiptCode: 'GR-202605-0001',
      purchaseOrderId: poId,
      warehouseId,
      status: 'UNDER_INSPECTION',
      createdById: qcUserId,
    });

    await expect(
      startReceiving(db, {
        purchaseOrderId: poId,
        warehouseId,
        receivedAt: '2026-05-08T10:00:00.000Z',
        receiverName: 'Le Van C',
      }, qcUserId)
    ).rejects.toMatchObject({
      error: { code: 'DUPLICATE_GR' },
    });
  });

  it('throws PO_NOT_AWAITING_RECEIVING when PO status is not WAITING_RECEIVING', async () => {
    await db.update(purchaseOrders).set({ status: 'SENT_TO_SUPPLIER' }).where(eq(purchaseOrders.id, poId));

    await expect(
      startReceiving(db, {
        purchaseOrderId: poId,
        warehouseId,
        receivedAt: '2026-05-08T10:15:00.000Z',
        receiverName: 'Pham Van D',
      }, qcUserId)
    ).rejects.toMatchObject({
      error: { code: 'PO_NOT_AWAITING_RECEIVING' },
    });
  });
});
