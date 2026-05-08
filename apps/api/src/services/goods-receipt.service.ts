import { and, eq, ilike, sql } from 'drizzle-orm';
import { db } from '../db';
import { goodsReceiptItems, goodsReceipts, packages, products, purchaseOrders } from '../db/schema';
import { logStatusChange } from './status-history.service';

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
  if (!purchaseOrder || purchaseOrder.status !== 'WAITING_RECEIVING') {
    throw { error: { code: 'PO_NOT_AWAITING_RECEIVING', status: 400, message: 'Đơn hàng chưa ở trạng thái chờ tiếp nhận' } };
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

export async function listReceipts(
  dbInstance: DB,
  filters: { status?: string; warehouseId?: string; purchaseOrderId?: string; limit?: number; offset?: number }
) {
  const { limit = 20, offset = 0 } = filters;
  const conditions = [];
  if (filters.status) conditions.push(eq(goodsReceipts.status, filters.status));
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

  return { ...receipt, items, packages: packageRows };
}
