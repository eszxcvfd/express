import { db } from '../db'
import {
  purchaseOrders,
  purchaseOrderItems,
  importRequests,
  importPlans,
  importPlanItems,
  supplierProducts,
  suppliers,
  products,
  statusHistory,
  supplierResponses,
  goodsReceipts,
  users,
} from '../db/schema'

import { eq, and, lte, sql, inArray } from 'drizzle-orm'

type DB = typeof db

// Generate PO code: PO-YYYYMM-NNNN
async function generateOrderCode(dbInstance: DB): Promise<string> {
  const now = new Date()
  const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`
  const [{ count }] = await dbInstance
    .select({ count: sql<number>`count(*)` })
    .from(purchaseOrders)
  const seq = String(Number(count) + 1).padStart(4, '0')
  return `PO-${ym}-${seq}`
}

async function logStatusChange(
  dbInstance: DB,
  params: {
    entityType: string
    entityId: string
    action: string
    fromStatus: string | null
    toStatus: string
    actorId?: string
    actorRole?: string
    reason?: string
  }
) {
  await dbInstance.insert(statusHistory).values({
    entityType: params.entityType,
    entityId: params.entityId,
    action: params.action,
    fromStatus: params.fromStatus ?? undefined,
    toStatus: params.toStatus,
    actorId: params.actorId ?? undefined,
    actorRole: params.actorRole ?? undefined,
    reason: params.reason ?? undefined,
  })
}

export async function createFromRequest(
  dbInstance: DB,
  requestId: string,
  actorId: string
) {
  // Check for existing PO for this request
  const existing = await dbInstance.query.purchaseOrders.findFirst({
    where: eq(purchaseOrders.requestId, requestId),
  })
  if (existing) {
    throw { error: { status: 409, message: 'Đơn hàng đã được tạo' } }
  }

  // Fetch request + plan + plan items with supplier pricing
  const [request] = await dbInstance
    .select()
    .from(importRequests)
    .where(eq(importRequests.id, requestId))
  if (!request) {
    throw { error: { status: 404, message: 'Yêu cầu nhập không tồn tại' } }
  }

  const [plan] = await dbInstance
    .select()
    .from(importPlans)
    .where(eq(importPlans.id, request.planId))
  if (!plan) {
    throw { error: { status: 404, message: 'Kế hoạch nhập không tồn tại' } }
  }

  const planItems = await dbInstance
    .select({
      id: importPlanItems.id,
      productId: importPlanItems.productId,
      supplierId: importPlanItems.supplierId,
      quantity: importPlanItems.quantity,
      priceAtSupplier: supplierProducts.priceAtSupplier,
    })
    .from(importPlanItems)
    .leftJoin(
      supplierProducts,
      and(
        eq(supplierProducts.supplierId, importPlanItems.supplierId),
        eq(supplierProducts.productId, importPlanItems.productId)
      )
    )
    .where(eq(importPlanItems.planId, plan.id))

  if (planItems.length === 0) {
    throw { error: { status: 400, message: 'Kế hoạch nhập không có sản phẩm' } }
  }

  // Derive supplierId from first plan item
  const supplierId = planItems[0].supplierId
  const orderCode = await generateOrderCode(dbInstance)

  const [order] = await dbInstance
    .insert(purchaseOrders)
    .values({
      orderCode,
      requestId,
      supplierId,
      warehouseId: plan.warehouseId,
      status: 'WAITING_PERIOD',
    })
    .returning()

  // Bulk insert order items
  await dbInstance.insert(purchaseOrderItems).values(
    planItems.map((item: any) => {
      const unitPrice = item.priceAtSupplier ?? 0
      return {
        orderId: order.id,
        productId: item.productId,
        quantity: item.quantity,
        unitPrice,
        subtotal: unitPrice * item.quantity,
      }
    })
  )

  await logStatusChange(dbInstance, {
    entityType: 'purchase_order',
    entityId: order.id,
    action: 'AUTO_CREATED',
    fromStatus: null,
    toStatus: 'WAITING_PERIOD',
    actorId,
    actorRole: 'warehouse_director',
  })

  return order
}

export async function checkAndSendPendingOrders(
  dbInstance: DB = db
): Promise<{ sent: number }> {
  const now = new Date()

  // Find WAITING_PERIOD orders whose import plan expectedDate has passed
  // and both accounting + warehouse_director have approved (via import_request status)
  const eligibleOrders = await dbInstance
    .select({ order: purchaseOrders, planId: importPlans.id })
    .from(purchaseOrders)
    .innerJoin(importRequests, eq(purchaseOrders.requestId, importRequests.id))
    .innerJoin(importPlans, eq(importRequests.planId, importPlans.id))
    .where(
      and(
        eq(purchaseOrders.status, 'WAITING_PERIOD'),
        eq(importRequests.status, 'WAREHOUSE_DIRECTOR_APPROVED'),
        lte(importPlans.expectedDate, now)
      )
    )

  if (eligibleOrders.length === 0) {
    return { sent: 0 }
  }

  const orderIds = eligibleOrders.map((r: any) => r.order.id)

  await dbInstance
    .update(purchaseOrders)
    .set({ status: 'SENT_TO_SUPPLIER', sentAt: now, updatedAt: now })
    .where(inArray(purchaseOrders.id, orderIds))

  for (const row of eligibleOrders) {
    await logStatusChange(dbInstance, {
      entityType: 'purchase_order',
      entityId: row.order.id,
      action: 'AUTO_SEND',
      fromStatus: 'WAITING_PERIOD',
      toStatus: 'SENT_TO_SUPPLIER',
    })
  }

  console.log('Scheduler: sent %d purchase orders to suppliers', eligibleOrders.length)
  return { sent: eligibleOrders.length }
}

export async function listOrders(
  filters: { status?: string; supplierId?: string; limit?: number; offset?: number },
  dbInstance: DB = db,
  userSupplierId?: string
) {
  let { limit = 20, offset = 0, status, supplierId: supplierFilter } = filters

  if (userSupplierId) {
    supplierFilter = userSupplierId
  }

  const conditions = []
  if (status) conditions.push(eq(purchaseOrders.status, status))
  if (supplierFilter) conditions.push(eq(purchaseOrders.supplierId, supplierFilter))

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined

  const rows = await dbInstance
    .select({
      id: purchaseOrders.id,
      orderCode: purchaseOrders.orderCode,
      requestId: purchaseOrders.requestId,
      supplierId: purchaseOrders.supplierId,
      supplierName: suppliers.name,
      status: purchaseOrders.status,
      sentAt: purchaseOrders.sentAt,
      cancelledAt: purchaseOrders.cancelledAt,
      createdAt: purchaseOrders.createdAt,
      updatedAt: purchaseOrders.updatedAt,
    })
    .from(purchaseOrders)
    .leftJoin(suppliers, eq(suppliers.id, purchaseOrders.supplierId))
    .where(whereClause)
    .orderBy(sql`${purchaseOrders.createdAt} DESC`)
    .limit(limit)
    .offset(offset)

  const [{ count }] = await dbInstance
    .select({ count: sql<number>`count(*)` })
    .from(purchaseOrders)
    .where(whereClause)

  return { orders: rows, total: Number(count) }
}

export async function getOrderDetail(orderId: string, dbInstance: DB = db, userSupplierId?: string) {
  try {
    const order = await dbInstance.query.purchaseOrders.findFirst({
      where: eq(purchaseOrders.id, orderId),
    })
    if (!order) {
      throw { error: { status: 404, message: 'Đơn hàng không tồn tại' } }
    }

    if (userSupplierId && order.supplierId !== userSupplierId) {
      throw { error: { status: 403, message: 'Bạn không có quyền truy cập đơn hàng này' } }
    }

    const items = await dbInstance
      .select({
        id: purchaseOrderItems.id,
        productId: purchaseOrderItems.productId,
        productName: products.name,
        quantity: purchaseOrderItems.quantity,
        unitPrice: purchaseOrderItems.unitPrice,
        subtotal: purchaseOrderItems.subtotal,
      })
      .from(purchaseOrderItems)
      .leftJoin(products, eq(products.id, purchaseOrderItems.productId))
      .where(eq(purchaseOrderItems.orderId, orderId))

    const [supplier] = await dbInstance
      .select()
      .from(suppliers)
      .where(eq(suppliers.id, order.supplierId))

    return { ...order, items, supplier: supplier ?? null }
  } catch (err: any) {
    console.error('[PurchaseOrderService] getOrderDetail error:', err)
    if (err.error) throw err
    throw { error: { status: 500, message: err.message || 'Internal Server Error' } }
  }
}


export async function sendOrderNow(
  dbInstance: DB,
  orderId: string,
  actorId: string
) {
  const order = await dbInstance.query.purchaseOrders.findFirst({
    where: eq(purchaseOrders.id, orderId),
  })
  if (!order) {
    throw { error: { code: 'NOT_FOUND', status: 404, message: 'Đơn hàng không tồn tại' } }
  }

  if (order.status !== 'WAITING_PERIOD') {
    throw { error: { code: 'BAD_REQUEST', status: 400, message: 'Đơn hàng đã được xử lý hoặc không ở trạng thái chờ gửi' } }
  }

  const now = new Date()
  const [updatedOrder] = await dbInstance
    .update(purchaseOrders)
    .set({ status: 'SENT_TO_SUPPLIER', sentAt: now, updatedAt: now })
    .where(eq(purchaseOrders.id, orderId))
    .returning()

  await logStatusChange(dbInstance, {
    entityType: 'purchase_order',
    entityId: orderId,
    action: 'MANUAL_SEND',
    fromStatus: 'WAITING_PERIOD',
    toStatus: 'SENT_TO_SUPPLIER',
    actorId,
    actorRole: 'system_administrator',
    reason: 'Admin forced send bypassing waiting period',
  })

  return updatedOrder
}

export async function recordResponse(
  dbInstance: DB,
  orderId: string,
  actorId: string,
  data: { hasStock: boolean; responseNote?: string },
  userSupplierId?: string,
  actorRole?: string
) {
  const order = await dbInstance.query.purchaseOrders.findFirst({
    where: eq(purchaseOrders.id, orderId),
  })
  if (!order) {
    throw { error: { code: 'NOT_FOUND', status: 404, message: 'Đơn hàng không tồn tại' } }
  }

  if (userSupplierId && order.supplierId !== userSupplierId) {
    throw { error: { code: 'FORBIDDEN', status: 403, message: 'Bạn không có quyền phản hồi đơn hàng này' } }
  }
  const existing = await dbInstance.query.supplierResponses.findFirst({
    where: eq(supplierResponses.orderId, orderId),
  })
  if (existing) {
    throw { error: { code: 'CONFLICT', status: 409, message: 'Phản hồi đã được ghi nhận' } }
  }

  // Allow responding if SENT_TO_SUPPLIER or if it is still in WAITING_PERIOD (early confirmation)
  const validStatuses = ['SENT_TO_SUPPLIER', 'WAITING_PERIOD']
  if (!validStatuses.includes(order.status) && actorRole !== 'system_administrator') {
    throw { error: { code: 'BAD_REQUEST', status: 400, message: 'Đơn hàng không ở trạng thái có thể phản hồi' } }
  }


  const newStatus = data.hasStock ? 'SUPPLIER_CONFIRMED_AVAILABLE' : 'SUPPLIER_CONFIRMED_UNAVAILABLE'
  const now = new Date()

  const [response] = await dbInstance
    .insert(supplierResponses)
    .values({
      orderId,
      hasStock: data.hasStock,
      responseNote: data.responseNote,
      respondedAt: now,
      respondedBy: actorId,
    })
    .returning()

  const [updatedOrder] = await dbInstance
    .update(purchaseOrders)
    .set({ status: newStatus, updatedAt: now })
    .where(eq(purchaseOrders.id, orderId))
    .returning()


  await logStatusChange(dbInstance, {
    entityType: 'purchase_order',
    entityId: orderId,
    action: 'SUPPLIER_RESPONSE',
    fromStatus: order.status,
    toStatus: newStatus,
    actorId,
    actorRole: actorRole ?? 'accounting_staff',
    reason: data.responseNote,
  })

  // Auto-create goods_receipt when supplier confirms available
  if (data.hasStock) {
    const { startReceiving } = await import('./goods-receipt.service')
    const alreadyExists = await dbInstance.query.goodsReceipts.findFirst({
      where: eq(goodsReceipts.purchaseOrderId, orderId),
    })
    if (!alreadyExists) {
      try {
        // Tìm nhân viên QC active đầu tiên để gán làm người tiếp nhận
        const qcStaff = await dbInstance.query.users.findFirst({
          where: and(
            eq(users.role, 'quality_management_staff'),
            eq(users.status, 'active')
          ),
        })
        const receiverName = qcStaff?.fullName ?? 'Hệ thống (tự động)'
        await startReceiving(
          dbInstance,
          {
            purchaseOrderId: orderId,
            warehouseId: updatedOrder.warehouseId!,
            receivedAt: now.toISOString(),
            receiverName,
          },
          actorId
        )
      } catch (grErr: any) {
        console.warn('[recordResponse] Could not auto-create goods receipt:', grErr?.error?.message || grErr)
      }
    }
  }

  return { order: updatedOrder, response }
}


export async function cancelOrder(
  dbInstance: DB,
  orderId: string,
  actorId: string,
  reason: string,
  actorRole?: string
) {
  const order = await dbInstance.query.purchaseOrders.findFirst({
    where: eq(purchaseOrders.id, orderId),
  })
  if (!order) {
    throw { error: { code: 'NOT_FOUND', status: 404, message: 'Đơn hàng không tồn tại' } }
  }

  // Admin can bypass status check
  if (order.status !== 'SUPPLIER_CONFIRMED_UNAVAILABLE' && actorRole !== 'system_administrator') {
    throw { error: { code: 'BAD_REQUEST', status: 400, message: 'Chỉ có thể hủy đơn hàng khi NCC không có hàng' } }
  }
  if (!reason || reason.trim().length < 5) {
    throw { error: { code: 'BAD_REQUEST', status: 400, message: 'Lý do hủy đơn hàng phải có ít nhất 5 ký tự' } }
  }

  const now = new Date()
  const [updatedOrder] = await dbInstance
    .update(purchaseOrders)
    .set({
      status: 'CANCELLED',
      cancelledAt: now,
      cancelReason: reason,
      cancelActorId: actorId,
      updatedAt: now,
    })
    .where(eq(purchaseOrders.id, orderId))
    .returning()

  await logStatusChange(dbInstance, {
    entityType: 'purchase_order',
    entityId: orderId,
    action: 'CANCEL',
    fromStatus: order.status,
    toStatus: 'CANCELLED',
    actorId,
    actorRole: actorRole ?? 'accounting_staff',
    reason,
  })

  return updatedOrder
}

