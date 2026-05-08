import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { db, bootstrap } from '../../src/db';
import { goodsReceiptItems, goodsReceipts, inventory, inventoryMovements, importPlans, importRequests, packages, products, purchaseOrderItems, purchaseOrders, statusHistory, storageLocations, suppliers, users, warehouses } from '../../src/db/schema';
import { eq } from 'drizzle-orm';
import { completeInspection, confirmLabels, confirmWarehouseIn, createGrDocument, getLabels, handleDefect, recordInspection, resolveDefect, sign, startReceiving, startWarehousing } from '../../src/services/goods-receipt.service';

describe('GoodsReceiptService - startReceiving (red)', () => {
  let qcUserId: string;
  const warehouseId = 'wh-gr-test-001';
  const supplierId = 'sup-gr-test-001';
  const poId = '11111111-1111-4111-8111-111111111111';
  const planId = '33333333-3333-4333-8333-333333333333';
  const requestId = '22222222-2222-4222-8222-222222222222';
  const locationId = 'loc-wh-gr-test-001-a1-1';

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = '';
    await bootstrap();
  });

  beforeEach(async () => {
    await db.delete(statusHistory);
    await db.delete(inventoryMovements);
    await db.delete(inventory);
    await db.delete(packages);
    await db.delete(goodsReceiptItems);
    await db.delete(goodsReceipts);
    await db.delete(purchaseOrderItems);
    await db.delete(purchaseOrders);
    await db.delete(importRequests);
    await db.delete(importPlans);
    await db.delete(products);
    await db.delete(storageLocations);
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

    await db.insert(storageLocations).values({
      id: locationId,
      warehouseId,
      code: 'A1-1',
      description: 'Day A ke 1 tang 1',
      status: 'active',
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
      warehouseId,
      status: 'WAITING_RECEIVING',
    });

    await db.insert(products).values({
      id: 'prod-001',
      name: 'Product 001',
      sku: 'SKU-001',
      category: 'General',
      unit: 'cai',
      price: 1000,
    });

    await db.insert(purchaseOrderItems).values({
      orderId: poId,
      productId: 'prod-001',
      quantity: 10,
      unitPrice: 1000,
      subtotal: 10000,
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

  describe('recordInspection', () => {
    it('transitions UNDER_INSPECTION to INSPECTION_PASSED on success', async () => {
      const [receipt] = await db.insert(goodsReceipts).values({
        receiptCode: 'GR-202605-INSP-001',
        purchaseOrderId: poId,
        warehouseId,
        status: 'UNDER_INSPECTION',
        createdById: qcUserId,
      }).returning();

      const result = await recordInspection(db, receipt.id, {
        result: 'PASS',
        inspectionResult: { note: 'All good' }
      }, qcUserId);

      expect(result.status).toBe('INSPECTION_PASSED');
      const saved = await db.query.goodsReceipts.findFirst({ where: eq(goodsReceipts.id, receipt.id) });
      expect(saved?.status).toBe('INSPECTION_PASSED');
      expect(saved?.inspectionResult).toEqual({ note: 'All good' });
    });

    it('transitions UNDER_INSPECTION to HAS_DEFECTS and records description', async () => {
      const [receipt] = await db.insert(goodsReceipts).values({
        receiptCode: 'GR-202605-INSP-002',
        purchaseOrderId: poId,
        warehouseId,
        status: 'UNDER_INSPECTION',
        createdById: qcUserId,
      }).returning();

      const result = await recordInspection(db, receipt.id, {
        result: 'DEFECT',
        inspectionResult: { note: 'Broken' },
        defectDescription: 'Some items are broken during transport'
      }, qcUserId);

      expect(result.status).toBe('HAS_DEFECTS');
      const saved = await db.query.goodsReceipts.findFirst({ where: eq(goodsReceipts.id, receipt.id) });
      expect(saved?.status).toBe('HAS_DEFECTS');
      expect(saved?.defectDescription).toBe('Some items are broken during transport');
    });

    it('throws error if defectDescription is too short', async () => {
      const [receipt] = await db.insert(goodsReceipts).values({
        receiptCode: 'GR-202605-INSP-003',
        purchaseOrderId: poId,
        warehouseId,
        status: 'UNDER_INSPECTION',
        createdById: qcUserId,
      }).returning();

      await expect(recordInspection(db, receipt.id, {
        result: 'DEFECT',
        inspectionResult: {},
        defectDescription: 'short'
      }, qcUserId)).rejects.toMatchObject({
        error: { code: 'BAD_REQUEST' }
      });
    });
  });

  describe('handleDefect', () => {
    it('transitions HAS_DEFECTS to PROCESSING_WITH_SUPPLIER', async () => {
      const [receipt] = await db.insert(goodsReceipts).values({
        receiptCode: 'GR-202605-DEF-001',
        purchaseOrderId: poId,
        warehouseId,
        status: 'HAS_DEFECTS',
        createdById: qcUserId,
      }).returning();

      const result = await handleDefect(db, receipt.id, qcUserId);
      expect(result.status).toBe('PROCESSING_WITH_SUPPLIER');
      const saved = await db.query.goodsReceipts.findFirst({ where: eq(goodsReceipts.id, receipt.id) });
      expect(saved?.status).toBe('PROCESSING_WITH_SUPPLIER');
      expect(saved?.defectActorId).toBe(qcUserId);
    });
  });

  describe('resolveDefect', () => {
    it('transitions PROCESSING_WITH_SUPPLIER to INSPECTION_PASSED when accepted', async () => {
      const [receipt] = await db.insert(goodsReceipts).values({
        receiptCode: 'GR-202605-RES-001',
        purchaseOrderId: poId,
        warehouseId,
        status: 'PROCESSING_WITH_SUPPLIER',
        createdById: qcUserId,
      }).returning();

      const result = await resolveDefect(db, receipt.id, {
        resolution: 'Supplier replaced items',
        acceptGoods: true
      }, qcUserId);

      expect(result.status).toBe('INSPECTION_PASSED');
      const logs = await db.select().from(statusHistory).where(eq(statusHistory.entityId, receipt.id));
      const resLog = logs.find(l => l.action === 'RESOLVE_DEFECT');
      expect(resLog?.toStatus).toBe('INSPECTION_PASSED');
      expect(resLog?.reason).toBe('Supplier replaced items');
    });

    it('transitions PROCESSING_WITH_SUPPLIER to CANCELLED when rejected', async () => {
      const [receipt] = await db.insert(goodsReceipts).values({
        receiptCode: 'GR-202605-RES-002',
        purchaseOrderId: poId,
        warehouseId,
        status: 'PROCESSING_WITH_SUPPLIER',
        createdById: qcUserId,
      }).returning();

      const result = await resolveDefect(db, receipt.id, {
        resolution: 'Refund requested',
        acceptGoods: false
      }, qcUserId);

      expect(result.status).toBe('CANCELLED');
    });
  });

  describe('sign', () => {
    it('transitions INSPECTION_PASSED to SIGNED and sets signed fields', async () => {
      const [receipt] = await db.insert(goodsReceipts).values({
        receiptCode: 'GR-202605-0002',
        purchaseOrderId: poId,
        warehouseId,
        status: 'INSPECTION_PASSED',
        createdById: qcUserId,
      }).returning();

      const result = await sign(db, receipt.id, qcUserId);
      expect(result.status).toBe('SIGNED');
      expect(result.signedById).toBe(qcUserId);
      expect(result.signedAt).toBeTruthy();

      const saved = await db.query.goodsReceipts.findFirst({ where: eq(goodsReceipts.id, receipt.id) });
      expect(saved?.status).toBe('SIGNED');
      expect(saved?.signedById).toBe(qcUserId);
    });

    it('rejects sign when receipt is not INSPECTION_PASSED', async () => {
      const [receipt] = await db.insert(goodsReceipts).values({
        receiptCode: 'GR-202605-0003',
        purchaseOrderId: poId,
        warehouseId,
        status: 'UNDER_INSPECTION',
        createdById: qcUserId,
      }).returning();

      await expect(sign(db, receipt.id, qcUserId)).rejects.toMatchObject({
        error: { code: 'BAD_REQUEST' },
      });
    });
  });

  describe('createGrDocument', () => {
    it('creates items/packages and transitions to GR_CREATED', async () => {
      const [receipt] = await db.insert(goodsReceipts).values({
        receiptCode: 'GR-202605-0004',
        purchaseOrderId: poId,
        warehouseId,
        status: 'SIGNED',
        createdById: qcUserId,
      }).returning();

      const result = await createGrDocument(db, receipt.id, {
        items: [{ productId: 'prod-001', actualQuantity: 8, plannedLocationId: locationId }],
        packages: [{ productId: 'prod-001', quantity: 8, locationId }],
      }, qcUserId);

      expect(result.status).toBe('GR_CREATED');

      const createdItems = await db.select().from(goodsReceiptItems).where(eq(goodsReceiptItems.receiptId, receipt.id));
      expect(createdItems.length).toBe(1);
      expect(createdItems[0].plannedLocationId).toBe(locationId);

      const createdPackages = await db.select().from(packages).where(eq(packages.receiptId, receipt.id));
      expect(createdPackages.length).toBe(1);
      expect(createdPackages[0].packageCode).toMatch(/^PKG-GR-202605-0004-\d{3}$/);
    });

    it('returns QUANTITY_EXCEEDS_PO warning and writes nothing when !force', async () => {
      const [receipt] = await db.insert(goodsReceipts).values({
        receiptCode: 'GR-202605-0005',
        purchaseOrderId: poId,
        warehouseId,
        status: 'SIGNED',
        createdById: qcUserId,
      }).returning();

      const result = await createGrDocument(db, receipt.id, {
        items: [{ productId: 'prod-001', actualQuantity: 20, plannedLocationId: locationId }],
        packages: [{ productId: 'prod-001', quantity: 20, locationId }],
      }, qcUserId);

      expect(result.warnings).toEqual(['QUANTITY_EXCEEDS_PO']);

      const createdItems = await db.select().from(goodsReceiptItems).where(eq(goodsReceiptItems.receiptId, receipt.id));
      expect(createdItems.length).toBe(0);
    });

    it('bypasses warning with force=true', async () => {
      const [receipt] = await db.insert(goodsReceipts).values({
        receiptCode: 'GR-202605-0006',
        purchaseOrderId: poId,
        warehouseId,
        status: 'SIGNED',
        createdById: qcUserId,
      }).returning();

      const result = await createGrDocument(db, receipt.id, {
        items: [{ productId: 'prod-001', actualQuantity: 20, plannedLocationId: locationId }],
        packages: [{ productId: 'prod-001', quantity: 20, locationId }],
        force: true,
      }, qcUserId);

      expect(result.status).toBe('GR_CREATED');
    });

    it('auto-creates missing product', async () => {
      const [receipt] = await db.insert(goodsReceipts).values({
        receiptCode: 'GR-202605-0007',
        purchaseOrderId: poId,
        warehouseId,
        status: 'SIGNED',
        createdById: qcUserId,
      }).returning();

      await createGrDocument(db, receipt.id, {
        items: [{ productId: 'prod-new-001', actualQuantity: 5, plannedLocationId: locationId }],
        packages: [{ productId: 'prod-new-001', quantity: 5, locationId }],
        force: true,
      }, qcUserId);

      const createdProduct = await db.query.products.findFirst({ where: eq(products.id, 'prod-new-001') });
      expect(createdProduct).toBeTruthy();
      expect(createdProduct?.category).toBe('Chua phan loai');
      expect(createdProduct?.price).toBe(0);
    });
  });

  describe('confirmLabels', () => {
    it('transitions GR_CREATED->LABELS_PRINTED and marks package labels printed', async () => {
      const [receipt] = await db.insert(goodsReceipts).values({
        receiptCode: 'GR-202605-0008',
        purchaseOrderId: poId,
        warehouseId,
        status: 'GR_CREATED',
        createdById: qcUserId,
      }).returning();
      const [item] = await db.insert(goodsReceiptItems).values({
        receiptId: receipt.id,
        productId: 'prod-001',
        expectedQuantity: 10,
        actualQuantity: 10,
        plannedLocationId: locationId,
      }).returning();
      await db.insert(packages).values({
        packageCode: 'PKG-GR-202605-0008-001',
        receiptId: receipt.id,
        receiptItemId: item.id,
        productId: 'prod-001',
        quantity: 10,
        locationId,
        labelPrinted: false,
      });

      const result = await confirmLabels(db, receipt.id, qcUserId);
      expect(result.status).toBe('LABELS_PRINTED');

      const savedReceipt = await db.query.goodsReceipts.findFirst({ where: eq(goodsReceipts.id, receipt.id) });
      expect(savedReceipt?.status).toBe('LABELS_PRINTED');
      const savedPackages = await db.select().from(packages).where(eq(packages.receiptId, receipt.id));
      expect(savedPackages.every((pkg) => pkg.labelPrinted)).toBe(true);
    });

    it('rejects confirmLabels when status is not GR_CREATED', async () => {
      const [receipt] = await db.insert(goodsReceipts).values({
        receiptCode: 'GR-202605-0009',
        purchaseOrderId: poId,
        warehouseId,
        status: 'SIGNED',
        createdById: qcUserId,
      }).returning();

      await expect(confirmLabels(db, receipt.id, qcUserId)).rejects.toMatchObject({
        error: { code: 'BAD_REQUEST' },
      });
    });
  });

  describe('completeInspection', () => {
    it('transitions LABELS_PRINTED->PENDING_WAREHOUSE_IN', async () => {
      const [receipt] = await db.insert(goodsReceipts).values({
        receiptCode: 'GR-202605-0010',
        purchaseOrderId: poId,
        warehouseId,
        status: 'LABELS_PRINTED',
        createdById: qcUserId,
      }).returning();

      const result = await completeInspection(db, receipt.id, qcUserId);
      expect(result.status).toBe('PENDING_WAREHOUSE_IN');

      const savedReceipt = await db.query.goodsReceipts.findFirst({ where: eq(goodsReceipts.id, receipt.id) });
      expect(savedReceipt?.status).toBe('PENDING_WAREHOUSE_IN');
    });

    it('rejects completeInspection when status is not LABELS_PRINTED', async () => {
      const [receipt] = await db.insert(goodsReceipts).values({
        receiptCode: 'GR-202605-0011',
        purchaseOrderId: poId,
        warehouseId,
        status: 'GR_CREATED',
        createdById: qcUserId,
      }).returning();

      await expect(completeInspection(db, receipt.id, qcUserId)).rejects.toMatchObject({
        error: { code: 'BAD_REQUEST' },
      });
    });
  });

  describe('getLabels', () => {
    it('returns print label data shape with product and location join', async () => {
      const [receipt] = await db.insert(goodsReceipts).values({
        receiptCode: 'GR-202605-0012',
        purchaseOrderId: poId,
        warehouseId,
        status: 'GR_CREATED',
        createdById: qcUserId,
      }).returning();
      const [item] = await db.insert(goodsReceiptItems).values({
        receiptId: receipt.id,
        productId: 'prod-001',
        expectedQuantity: 10,
        actualQuantity: 10,
        plannedLocationId: locationId,
      }).returning();
      await db.insert(packages).values({
        packageCode: 'PKG-GR-202605-0012-001',
        receiptId: receipt.id,
        receiptItemId: item.id,
        productId: 'prod-001',
        quantity: 10,
        locationId,
        labelPrinted: true,
      });

      const result = await getLabels(db, receipt.id);
      expect(result.receiptCode).toBe('GR-202605-0012');
      expect(result.packages.length).toBe(1);
      expect(result.packages[0].productName).toBe('Product 001');
      expect(result.packages[0].locationCode).toBe('A1-1');
      expect(result.packages[0].receiptCode).toBe('GR-202605-0012');
    });
  });

  describe('startWarehousing', () => {
    it('transitions PENDING_WAREHOUSE_IN to WAREHOUSING', async () => {
      const [receipt] = await db.insert(goodsReceipts).values({
        receiptCode: 'GR-202605-0013',
        purchaseOrderId: poId,
        warehouseId,
        status: 'PENDING_WAREHOUSE_IN',
        createdById: qcUserId,
      }).returning();

      const result = await startWarehousing(db, receipt.id, qcUserId);
      expect(result.status).toBe('WAREHOUSING');
      const saved = await db.query.goodsReceipts.findFirst({ where: eq(goodsReceipts.id, receipt.id) });
      expect(saved?.status).toBe('WAREHOUSING');
    });
  });

  describe('confirmWarehouseIn', () => {
    it('transitions WAREHOUSING->COMPLETED and updates inventory', async () => {
      const [receipt] = await db.insert(goodsReceipts).values({
        receiptCode: 'GR-202605-0014',
        purchaseOrderId: poId,
        warehouseId,
        status: 'WAREHOUSING',
        createdById: qcUserId,
      }).returning();

      const [item] = await db.insert(goodsReceiptItems).values({
        receiptId: receipt.id,
        productId: 'prod-001',
        expectedQuantity: 10,
        actualQuantity: 6,
        plannedLocationId: locationId,
      }).returning();

      const result = await confirmWarehouseIn(db, receipt.id, {
        itemUpdates: [{ itemId: item.id, actualLocationId: locationId }],
      }, qcUserId);

      expect(result.status).toBe('COMPLETED');
      expect(result.inventoryUpdated).toBe(true);
      expect(result.movementsCreated).toBe(1);

      const savedItem = await db.query.goodsReceiptItems.findFirst({ where: eq(goodsReceiptItems.id, item.id) });
      expect(savedItem?.actualLocationId).toBe(locationId);

      const inv = await db.query.inventory.findFirst({
        where: eq(inventory.warehouseId, warehouseId),
      });
      expect(inv?.quantity).toBe(6);
    });
  });
});
