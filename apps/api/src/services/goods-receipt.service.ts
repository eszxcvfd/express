import { and, eq, ilike, inArray, sql } from 'drizzle-orm';
import { db } from '../db';
import { goodsReceiptItems, goodsReceipts, packages, products, purchaseOrderItems, purchaseOrders, storageLocations } from '../db/schema';
import { logStatusChange } from './status-history.service';
import { updateInventory } from './inventory.service';

type DB = typeof db;

async function generateReceiptCode(dbInstance: DB): Promise<string> {
  const now = new Date();
  const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
  const prefix = `GR-${ym}-`;
  const [{ count }] = await dbInstance
    .select({ count: sql<number>`count(*)` })
    .from(goodsReceipts)
    .where(ilike(goodsReceipts.receiptCode, `${prefix}%`));
  const seq = String(Number(count || 0) + 1).padStart(4, '0');
  return `${prefix}${seq}`;
}

export async function startReceiving(
  dbInstance: DB,
  data: {
    purchaseOrderId: string;
    warehouseId: string;
    receivedAt: string;
    receiverName: string;
  },
  actorId: string
) {
  const purchaseOrder = await dbInstance.query.purchaseOrders.findFirst({
    where: eq(purchaseOrders.id, data.purchaseOrderId),
  });
  if (!purchaseOrder || (purchaseOrder.status !== 'WAITING_RECEIVING' && purchaseOrder.status !== 'SUPPLIER_CONFIRMED_AVAILABLE')) {
    throw { error: { code: 'PO_NOT_AWAITING_RECEIVING', status: 400, message: 'Đơn hàng chưa ở trạng thái có thể tiếp nhận' } };
  }

  const existing = await dbInstance.query.goodsReceipts.findFirst({
    where: eq(goodsReceipts.purchaseOrderId, data.purchaseOrderId),
  });
  if (existing) {
    throw { error: { code: 'DUPLICATE_GR', status: 409, message: 'Phiếu nhập kho cho đơn hàng này đã tồn tại' } };
  }

  const receiptCode = await generateReceiptCode(dbInstance);
  const [created] = await dbInstance.insert(goodsReceipts).values({
    receiptCode,
    purchaseOrderId: data.purchaseOrderId,
    warehouseId: data.warehouseId,
    status: 'UNDER_INSPECTION',
    receivedAt: new Date(data.receivedAt),
    receiverName: data.receiverName,
    createdById: actorId,
  }).returning();

  await logStatusChange(dbInstance, {
    entityType: 'goods_receipt',
    entityId: created.id,
    actorId,
    actorRole: 'quality_management_staff',
    action: 'START_RECEIVING',
    fromStatus: 'WAITING_RECEIVING',
    toStatus: 'UNDER_INSPECTION',
  });

  return {
    id: created.id,
    receiptCode: created.receiptCode,
    status: created.status,
  };
}

export async function recordInspection(
  dbInstance: DB,
  id: string,
  data: {
    result: 'PASS' | 'DEFECT';
    inspectionResult: Record<string, unknown>;
    defectDescription?: string;
  },
  actorId: string
) {
  const receipt = await dbInstance.query.goodsReceipts.findFirst({
    where: eq(goodsReceipts.id, id),
  });
  if (!receipt) {
    throw { error: { code: 'NOT_FOUND', status: 404, message: 'Phiếu nhập kho không tồn tại' } };
  }
  if (receipt.status !== 'UNDER_INSPECTION') {
    throw { error: { code: 'BAD_REQUEST', status: 400, message: 'Phiếu không ở trạng thái kiểm tra' } };
  }

  if (data.result === 'DEFECT' && (!data.defectDescription || data.defectDescription.trim().length < 10)) {
    throw { error: { code: 'BAD_REQUEST', status: 400, message: 'Mô tả sai sót phải có ít nhất 10 ký tự' } };
  }

  const nextStatus = data.result === 'PASS' ? 'INSPECTION_PASSED' : 'HAS_DEFECTS';
  await dbInstance
    .update(goodsReceipts)
    .set({
      inspectionResult: data.inspectionResult,
      defectDescription: data.result === 'DEFECT' ? data.defectDescription : null,
      status: nextStatus,
      updatedAt: new Date(),
    })
    .where(eq(goodsReceipts.id, id));

  await logStatusChange(dbInstance, {
    entityType: 'goods_receipt',
    entityId: id,
    actorId,
    actorRole: 'quality_management_staff',
    action: 'INSPECT',
    fromStatus: 'UNDER_INSPECTION',
    toStatus: nextStatus,
    reason: data.result === 'DEFECT' ? data.defectDescription : undefined,
  });

  return { id, status: nextStatus };
}

export async function handleDefect(dbInstance: DB, id: string, actorId: string) {
  const receipt = await dbInstance.query.goodsReceipts.findFirst({
    where: eq(goodsReceipts.id, id),
  });
  if (!receipt) {
    throw { error: { code: 'NOT_FOUND', status: 404, message: 'Phiếu nhập kho không tồn tại' } };
  }
  if (receipt.status !== 'HAS_DEFECTS') {
    throw { error: { code: 'BAD_REQUEST', status: 400, message: 'Phiếu không ở trạng thái có sai sót' } };
  }

  await dbInstance.update(goodsReceipts).set({
    status: 'PROCESSING_WITH_SUPPLIER',
    defectActorId: actorId,
    defectActedAt: new Date(),
    updatedAt: new Date(),
  }).where(eq(goodsReceipts.id, id));

  await logStatusChange(dbInstance, {
    entityType: 'goods_receipt',
    entityId: id,
    actorId,
    actorRole: 'warehouse_director',
    action: 'HANDLE_DEFECT',
    fromStatus: 'HAS_DEFECTS',
    toStatus: 'PROCESSING_WITH_SUPPLIER',
  });

  return { id, status: 'PROCESSING_WITH_SUPPLIER' };
}

export async function resolveDefect(
  dbInstance: DB,
  id: string,
  data: { resolution: string; acceptGoods: boolean },
  actorId: string
) {
  const receipt = await dbInstance.query.goodsReceipts.findFirst({
    where: eq(goodsReceipts.id, id),
  });
  if (!receipt) {
    throw { error: { code: 'NOT_FOUND', status: 404, message: 'Phiếu nhập kho không tồn tại' } };
  }
  if (receipt.status !== 'PROCESSING_WITH_SUPPLIER') {
    throw { error: { code: 'BAD_REQUEST', status: 400, message: 'Phiếu không ở trạng thái đang xử lý với NCC' } };
  }

  const nextStatus = data.acceptGoods ? 'INSPECTION_PASSED' : 'CANCELLED';
  
  await dbInstance.update(goodsReceipts).set({
    status: nextStatus,
    updatedAt: new Date(),
  }).where(eq(goodsReceipts.id, id));

  await logStatusChange(dbInstance, {
    entityType: 'goods_receipt',
    entityId: id,
    actorId,
    actorRole: 'warehouse_director',
    action: 'RESOLVE_DEFECT',
    fromStatus: 'PROCESSING_WITH_SUPPLIER',
    toStatus: nextStatus,
    reason: data.resolution,
  });

  return { id, status: nextStatus };
}

export async function sign(dbInstance: DB, id: string, actorId: string) {
  const receipt = await dbInstance.query.goodsReceipts.findFirst({
    where: eq(goodsReceipts.id, id),
  });
  if (!receipt) {
    throw { error: { code: 'NOT_FOUND', status: 404, message: 'Phiếu nhập kho không tồn tại' } };
  }
  if (receipt.status !== 'INSPECTION_PASSED') {
    throw { error: { code: 'BAD_REQUEST', status: 400, message: 'Phiếu không ở trạng thái có thể ký' } };
  }

  const signedAt = new Date();
  await dbInstance.update(goodsReceipts).set({
    status: 'SIGNED',
    signedById: actorId,
    signedAt,
    updatedAt: signedAt,
  }).where(eq(goodsReceipts.id, id));

  await logStatusChange(dbInstance, {
    entityType: 'goods_receipt',
    entityId: id,
    actorId,
    actorRole: 'quality_management_staff',
    action: 'SIGN',
    fromStatus: 'INSPECTION_PASSED',
    toStatus: 'SIGNED',
  });

  return { id, status: 'SIGNED', signedAt, signedById: actorId };
}

export async function createGrDocument(
  dbInstance: DB,
  id: string,
  data: {
    items: Array<{ productId: string; actualQuantity: number; plannedLocationId: string; mfgDate?: string; expDate?: string }>;
    packages: Array<{ productId: string; quantity: number; locationId: string }>;
    force?: boolean;
  },
  actorId: string
) {
  const receipt = await dbInstance.query.goodsReceipts.findFirst({
    where: eq(goodsReceipts.id, id),
  });
  if (!receipt) {
    throw { error: { code: 'NOT_FOUND', status: 404, message: 'Phiếu nhập kho không tồn tại' } };
  }
  if (receipt.status !== 'SIGNED') {
    throw { error: { code: 'BAD_REQUEST', status: 400, message: 'Phiếu không ở trạng thái có thể tạo chứng từ nhập kho' } };
  }

  const poItems = await dbInstance
    .select({
      productId: purchaseOrderItems.productId,
      quantity: purchaseOrderItems.quantity,
    })
    .from(purchaseOrderItems)
    .where(eq(purchaseOrderItems.orderId, receipt.purchaseOrderId));

  const expectedByProduct = new Map<string, number>(
    poItems.map((item: { productId: string; quantity: unknown }) => [item.productId, Number(item.quantity)])
  );
  const hasOverrun = data.items.some((item) => item.actualQuantity > (expectedByProduct.get(item.productId) ?? 0));
  if (hasOverrun && !data.force) {
    return { id, status: receipt.status, warnings: ['QUANTITY_EXCEEDS_PO'] as const };
  }

  for (const item of data.items) {
    const product = await dbInstance.query.products.findFirst({
      where: eq(products.id, item.productId),
    });
    if (!product) {
      await dbInstance.insert(products).values({
        id: item.productId,
        name: item.productId,
        sku: item.productId,
        category: 'Chua phan loai',
        unit: 'cai',
        price: 0,
      });
    }
  }

  const insertedItems: Record<string, string> = {};
  for (const item of data.items) {
    const [createdItem] = await dbInstance.insert(goodsReceiptItems).values({
      receiptId: id,
      productId: item.productId,
      expectedQuantity: expectedByProduct.get(item.productId) ?? item.actualQuantity,
      actualQuantity: item.actualQuantity,
      plannedLocationId: item.plannedLocationId,
      mfgDate: item.mfgDate ? new Date(item.mfgDate) : undefined,
      expDate: item.expDate ? new Date(item.expDate) : undefined,
    }).returning();
    insertedItems[item.productId] = createdItem.id;
  }

  let packageSeq = 1;
  for (const pkg of data.packages) {
    const itemId = insertedItems[pkg.productId];
    const packageCode = `PKG-${receipt.receiptCode}-${String(packageSeq).padStart(3, '0')}`;
    packageSeq += 1;
    await dbInstance.insert(packages).values({
      packageCode,
      receiptId: id,
      receiptItemId: itemId,
      productId: pkg.productId,
      quantity: pkg.quantity,
      locationId: pkg.locationId,
    });
  }

  await dbInstance.update(goodsReceipts).set({
    status: 'GR_CREATED',
    updatedAt: new Date(),
  }).where(eq(goodsReceipts.id, id));

  await logStatusChange(dbInstance, {
    entityType: 'goods_receipt',
    entityId: id,
    actorId,
    actorRole: 'quality_management_staff',
    action: 'CREATE_GR_DOCUMENT',
    fromStatus: 'SIGNED',
    toStatus: 'GR_CREATED',
  });

  return { id, status: 'GR_CREATED', warnings: [] as string[] };
}

export async function confirmLabels(dbInstance: DB, id: string, actorId: string) {
  const receipt = await dbInstance.query.goodsReceipts.findFirst({
    where: eq(goodsReceipts.id, id),
  });
  if (!receipt) {
    throw { error: { code: 'NOT_FOUND', status: 404, message: 'Phiếu nhập kho không tồn tại' } };
  }
  if (receipt.status !== 'GR_CREATED') {
    throw { error: { code: 'BAD_REQUEST', status: 400, message: 'Phiếu không ở trạng thái xác nhận dán nhãn' } };
  }

  await dbInstance.update(packages).set({ labelPrinted: true }).where(eq(packages.receiptId, id));
  await dbInstance.update(goodsReceipts).set({
    status: 'LABELS_PRINTED',
    updatedAt: new Date(),
  }).where(eq(goodsReceipts.id, id));

  await logStatusChange(dbInstance, {
    entityType: 'goods_receipt',
    entityId: id,
    actorId,
    actorRole: 'quality_management_staff',
    action: 'CONFIRM_LABELS',
    fromStatus: 'GR_CREATED',
    toStatus: 'LABELS_PRINTED',
  });

  return { id, status: 'LABELS_PRINTED' };
}

export async function completeInspection(dbInstance: DB, id: string, actorId: string) {
  const receipt = await dbInstance.query.goodsReceipts.findFirst({
    where: eq(goodsReceipts.id, id),
  });
  if (!receipt) {
    throw { error: { code: 'NOT_FOUND', status: 404, message: 'Phiếu nhập kho không tồn tại' } };
  }
  if (receipt.status !== 'LABELS_PRINTED') {
    throw { error: { code: 'BAD_REQUEST', status: 400, message: 'Phiếu không ở trạng thái hoàn thành kiểm tra' } };
  }

  await dbInstance.update(goodsReceipts).set({
    status: 'PENDING_WAREHOUSE_IN',
    updatedAt: new Date(),
  }).where(eq(goodsReceipts.id, id));

  await logStatusChange(dbInstance, {
    entityType: 'goods_receipt',
    entityId: id,
    actorId,
    actorRole: 'quality_management_staff',
    action: 'COMPLETE_INSPECTION',
    fromStatus: 'LABELS_PRINTED',
    toStatus: 'PENDING_WAREHOUSE_IN',
  });

  return { id, status: 'PENDING_WAREHOUSE_IN' };
}

export async function getLabels(dbInstance: DB, id: string) {
  const receipt = await dbInstance.query.goodsReceipts.findFirst({
    where: eq(goodsReceipts.id, id),
  });
  if (!receipt) {
    throw { error: { code: 'NOT_FOUND', status: 404, message: 'Phiếu nhập kho không tồn tại' } };
  }

  const labelPackages = await dbInstance
    .select({
      packageCode: packages.packageCode,
      productId: packages.productId,
      productName: products.name,
      quantity: packages.quantity,
      unit: products.unit,
      locationCode: storageLocations.code,
    })
    .from(packages)
    .leftJoin(products, eq(packages.productId, products.id))
    .leftJoin(storageLocations, eq(packages.locationId, storageLocations.id))
    .where(eq(packages.receiptId, id));

  return {
    receiptCode: receipt.receiptCode,
    packages: labelPackages.map((item: {
      packageCode: string;
      productId: string;
      productName: string | null;
      quantity: number;
      unit: string | null;
      locationCode: string | null;
    }) => ({
      ...item,
      receiptCode: receipt.receiptCode,
    })),
  };
}

export async function startWarehousing(dbInstance: DB, id: string, actorId: string) {
  const receipt = await dbInstance.query.goodsReceipts.findFirst({
    where: eq(goodsReceipts.id, id),
  });
  if (!receipt) {
    throw { error: { code: 'NOT_FOUND', status: 404, message: 'Phiếu nhập kho không tồn tại' } };
  }
  if (receipt.status !== 'PENDING_WAREHOUSE_IN') {
    throw { error: { code: 'BAD_REQUEST', status: 400, message: 'Phiếu chưa sẵn sàng nhập kho' } };
  }

  await dbInstance.update(goodsReceipts).set({
    status: 'WAREHOUSING',
    updatedAt: new Date(),
  }).where(eq(goodsReceipts.id, id));

  await logStatusChange(dbInstance, {
    entityType: 'goods_receipt',
    entityId: id,
    actorId,
    actorRole: 'warehouse_operator',
    action: 'START_WAREHOUSING',
    fromStatus: 'PENDING_WAREHOUSE_IN',
    toStatus: 'WAREHOUSING',
  });

  return { id, status: 'WAREHOUSING' };
}

export async function confirmWarehouseIn(
  dbInstance: DB,
  id: string,
  data: { itemUpdates: Array<{ itemId: string; actualLocationId: string }> },
  actorId: string
) {
  const receipt = await dbInstance.query.goodsReceipts.findFirst({
    where: eq(goodsReceipts.id, id),
  });
  if (!receipt) {
    throw { error: { code: 'NOT_FOUND', status: 404, message: 'Phiếu nhập kho không tồn tại' } };
  }
  if (receipt.status !== 'WAREHOUSING') {
    throw { error: { code: 'BAD_REQUEST', status: 400, message: 'Phiếu chưa ở trạng thái đang nhập kho' } };
  }

  for (const itemUpdate of data.itemUpdates) {
    await dbInstance.update(goodsReceiptItems).set({
      actualLocationId: itemUpdate.actualLocationId,
    }).where(eq(goodsReceiptItems.id, itemUpdate.itemId));
  }

  const items = await dbInstance
    .select({
      productId: goodsReceiptItems.productId,
      actualQuantity: goodsReceiptItems.actualQuantity,
      locationId: goodsReceiptItems.actualLocationId,
    })
    .from(goodsReceiptItems)
    .where(eq(goodsReceiptItems.receiptId, id));

  for (const item of items) {
    const existingProduct = await dbInstance.query.products.findFirst({
      where: eq(products.id, item.productId),
    });
    if (!existingProduct) {
      await dbInstance.insert(products).values({
        id: item.productId,
        name: item.productId,
        sku: item.productId,
        category: 'Chua phan loai',
        unit: 'cai',
        price: 0,
      });
    }
  }

  const inventoryItems = items.map((item: {
    productId: string;
    actualQuantity: number;
    locationId: string | null;
  }) => ({
    productId: item.productId,
    warehouseId: receipt.warehouseId,
    locationId: item.locationId ?? '',
    actualQuantity: item.actualQuantity,
  }));

  const inventoryResult = await updateInventory(dbInstance, {
    receiptId: id,
    actorId,
    items: inventoryItems,
  });

  await dbInstance.update(goodsReceipts).set({
    status: 'COMPLETED',
    updatedAt: new Date(),
  }).where(eq(goodsReceipts.id, id));

  await logStatusChange(dbInstance, {
    entityType: 'goods_receipt',
    entityId: id,
    actorId,
    actorRole: 'warehouse_operator',
    action: 'CONFIRM_WAREHOUSE_IN',
    fromStatus: 'WAREHOUSING',
    toStatus: 'COMPLETED',
  });

  return {
    id,
    status: 'COMPLETED',
    inventoryUpdated: true,
    movementsCreated: inventoryResult.movementsCreated,
  };
}

export async function listReceipts(
  dbInstance: DB,
  filters: { status?: string; statuses?: string[]; warehouseId?: string; purchaseOrderId?: string; limit?: number; offset?: number }
) {
  const { limit = 20, offset = 0 } = filters;
  const conditions = [];
  if (filters.statuses && filters.statuses.length > 0) {
    conditions.push(inArray(goodsReceipts.status, filters.statuses));
  } else if (filters.status) {
    conditions.push(eq(goodsReceipts.status, filters.status));
  }
  if (filters.warehouseId) conditions.push(eq(goodsReceipts.warehouseId, filters.warehouseId));
  if (filters.purchaseOrderId) conditions.push(eq(goodsReceipts.purchaseOrderId, filters.purchaseOrderId));
  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const receipts = await dbInstance
    .select()
    .from(goodsReceipts)
    .where(whereClause)
    .limit(limit)
    .offset(offset);

  const [{ count }] = await dbInstance
    .select({ count: sql<number>`count(*)` })
    .from(goodsReceipts)
    .where(whereClause);

  return { total: Number(count || 0), receipts };
}

export async function getReceiptDetail(dbInstance: DB, id: string) {
  const receipt = await dbInstance.query.goodsReceipts.findFirst({
    where: eq(goodsReceipts.id, id),
  });
  if (!receipt) {
    throw { error: { code: 'NOT_FOUND', status: 404, message: 'Phiếu nhập kho không tồn tại' } };
  }

  const items = await dbInstance
    .select({
      id: goodsReceiptItems.id,
      productId: goodsReceiptItems.productId,
      productName: products.name,
      expectedQuantity: goodsReceiptItems.expectedQuantity,
      actualQuantity: goodsReceiptItems.actualQuantity,
      plannedLocationId: goodsReceiptItems.plannedLocationId,
      actualLocationId: goodsReceiptItems.actualLocationId,
      mfgDate: goodsReceiptItems.mfgDate,
      expDate: goodsReceiptItems.expDate,
    })
    .from(goodsReceiptItems)
    .leftJoin(products, eq(goodsReceiptItems.productId, products.id))
    .where(eq(goodsReceiptItems.receiptId, id));

  // Lấy danh sách sản phẩm từ đơn mua hàng để QC dùng khi chưa có GR items
  const poItems = await dbInstance
    .select({
      id: purchaseOrderItems.id,
      productId: purchaseOrderItems.productId,
      productName: products.name,
      quantity: purchaseOrderItems.quantity,
      unitPrice: purchaseOrderItems.unitPrice,
    })
    .from(purchaseOrderItems)
    .leftJoin(products, eq(purchaseOrderItems.productId, products.id))
    .where(eq(purchaseOrderItems.orderId, receipt.purchaseOrderId));

  const packageRows = await dbInstance
    .select({
      id: packages.id,
      packageCode: packages.packageCode,
      productId: packages.productId,
      quantity: packages.quantity,
      locationId: packages.locationId,
      labelPrinted: packages.labelPrinted,
    })
    .from(packages)
    .where(eq(packages.receiptId, id));

  // Lấy vị trí kho còn active cho warehouse của phiếu
  const availableLocations = await dbInstance
    .select({ id: storageLocations.id, code: storageLocations.code })
    .from(storageLocations)
    .where(and(
      eq(storageLocations.warehouseId, receipt.warehouseId),
      eq(storageLocations.status, 'active')
    ));

  return { ...receipt, items, poItems, packages: packageRows, availableLocations };
}
