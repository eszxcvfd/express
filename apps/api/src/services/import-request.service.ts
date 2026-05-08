import { db } from '../db'
import { importRequests, importPlans, importPlanItems, products, suppliers } from '../db/schema'
import { eq, and, sql, desc, ilike } from 'drizzle-orm'
import { logStatusChange } from './status-history.service'

export async function generateRequestCode(): Promise<string> {
  const now = new Date()
  const yearMonth = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`
  const prefix = `YC-${yearMonth}-`
  const result = await db
    .select({ count: sql<number>`count(*)` })
    .from(importRequests)
    .where(ilike(importRequests.requestCode, `${prefix}%`))
  const count = Number(result[0]?.count || 0)
  const nextNumber = String(count + 1).padStart(4, '0')
  return `${prefix}${nextNumber}`
}

export async function createFromPlan(planId: string, actorId: string) {
  const existing = await db
    .select()
    .from(importRequests)
    .where(eq(importRequests.planId, planId))
    .limit(1)
  if (existing.length > 0) {
    throw {
      ok: false,
      error: { code: 'ALREADY_EXISTS', message: 'Phiếu yêu cầu cho kế hoạch này đã tồn tại', status: 409 },
    }
  }

  const requestCode = await generateRequestCode()
  const [request] = await db
    .insert(importRequests)
    .values({ requestCode, planId, status: 'PENDING_WAREHOUSE_DIRECTOR' })
    .returning()

  await logStatusChange(db, {
    entityType: 'import_request',
    entityId: request.id,
    actorId,
    actorRole: 'accounting_staff',
    action: 'CREATE',
    fromStatus: null,
    toStatus: 'PENDING_WAREHOUSE_DIRECTOR',
  })

  return request
}

export async function listRequests(filters: {
  status?: string
  search?: string
  limit: number
  offset: number
}) {
  let query = db
    .select({
      id: importRequests.id,
      requestCode: importRequests.requestCode,
      planId: importRequests.planId,
      planCode: importPlans.planCode,
      status: importRequests.status,
      createdAt: importRequests.createdAt,
      updatedAt: importRequests.updatedAt,
    })
    .from(importRequests)
    .innerJoin(importPlans, eq(importRequests.planId, importPlans.id))

  let countQuery = db
    .select({ count: sql<number>`count(*)` })
    .from(importRequests)
    .innerJoin(importPlans, eq(importRequests.planId, importPlans.id))

  const conditions: any[] = []
  if (filters.status) conditions.push(eq(importRequests.status, filters.status))
  if (filters.search) conditions.push(ilike(importRequests.requestCode, `%${filters.search}%`))

  if (conditions.length > 0) {
    const whereClause = and(...conditions)
    query = (query as any).where(whereClause)
    countQuery = (countQuery as any).where(whereClause)
  }

  const [totalResult] = await countQuery
  const requests = await (query as any)
    .orderBy(desc(importRequests.createdAt))
    .limit(filters.limit)
    .offset(filters.offset)

  return { requests, total: Number(totalResult?.count || 0) }
}

export async function getRequestDetail(requestId: string) {
  const [request] = await db
    .select({
      id: importRequests.id,
      requestCode: importRequests.requestCode,
      planId: importRequests.planId,
      planCode: importPlans.planCode,
      status: importRequests.status,
      warehouseId: importPlans.warehouseId,
      expectedDate: importPlans.expectedDate,
      periodNote: importPlans.periodNote,
      warehouseDirectorNote: importRequests.warehouseDirectorNote,
      createdAt: importRequests.createdAt,
      updatedAt: importRequests.updatedAt,
    })
    .from(importRequests)
    .innerJoin(importPlans, eq(importRequests.planId, importPlans.id))
    .where(eq(importRequests.id, requestId))
    .limit(1)

  if (!request) {
    throw { ok: false, error: { code: 'NOT_FOUND', message: 'Phiếu yêu cầu không tồn tại', status: 404 } }
  }

  const items = await db
    .select({
      id: importPlanItems.id,
      productId: importPlanItems.productId,
      productName: products.name,
      sku: products.sku,
      unit: products.unit,
      supplierId: importPlanItems.supplierId,
      supplierName: suppliers.name,
      quantity: importPlanItems.quantity,
      expectedPrice: importPlanItems.expectedPrice,
    })
    .from(importPlanItems)
    .innerJoin(products, eq(importPlanItems.productId, products.id))
    .innerJoin(suppliers, eq(importPlanItems.supplierId, suppliers.id))
    .where(eq(importPlanItems.planId, request.planId))

  return { ...request, rejectionReason: request.warehouseDirectorNote, items }
}

export async function approveRequest(requestId: string, actorId: string) {
  const [request] = await db
    .select()
    .from(importRequests)
    .where(eq(importRequests.id, requestId))
    .limit(1)
  if (!request) {
    throw { ok: false, error: { code: 'NOT_FOUND', message: 'Phiếu yêu cầu không tồn tại', status: 404 } }
  }
  if (request.status !== 'PENDING_WAREHOUSE_DIRECTOR') {
    throw { ok: false, error: { code: 'BAD_REQUEST', message: 'Phiếu yêu cầu không ở trạng thái chờ duyệt', status: 400 } }
  }

  const [updated] = await db
    .update(importRequests)
    .set({
      status: 'WAREHOUSE_DIRECTOR_APPROVED',
      warehouseDirectorActorId: actorId,
      warehouseDirectorActedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(importRequests.id, requestId))
    .returning()

  await logStatusChange(db, {
    entityType: 'import_request',
    entityId: requestId,
    actorId,
    actorRole: 'warehouse_director',
    action: 'APPROVE',
    fromStatus: 'PENDING_WAREHOUSE_DIRECTOR',
    toStatus: 'WAREHOUSE_DIRECTOR_APPROVED',
  })

  let order
  try {
    const { createFromRequest } = await import('./purchase-order.service')
    order = await createFromRequest(db, requestId, actorId)
  } catch (err: any) {
    // Rollback: revert status back so user can retry
    await db
      .update(importRequests)
      .set({
        status: 'PENDING_WAREHOUSE_DIRECTOR',
        warehouseDirectorActorId: null,
        warehouseDirectorActedAt: null,
        updatedAt: new Date(),
      })
      .where(eq(importRequests.id, requestId))
    console.error('[approveRequest] PO creation failed, rolled back import request status:', err)
    throw {
      ok: false,
      error: {
        status: 500,
        code: 'PO_CREATION_FAILED',
        message: err?.error?.message || err?.message || 'Không thể tạo đơn hàng mua. Vui lòng thử lại.',
      },
    }
  }

  return { request: updated, order }
}


export async function rejectRequest(requestId: string, actorId: string, reason: string) {
  if (!reason || reason.trim().length < 5) {
    throw { ok: false, error: { code: 'BAD_REQUEST', message: 'Lý do từ chối phải có ít nhất 5 ký tự', status: 400 } }
  }

  const [request] = await db
    .select()
    .from(importRequests)
    .where(eq(importRequests.id, requestId))
    .limit(1)
  if (!request) {
    throw { ok: false, error: { code: 'NOT_FOUND', message: 'Phiếu yêu cầu không tồn tại', status: 404 } }
  }
  if (request.status !== 'PENDING_WAREHOUSE_DIRECTOR') {
    throw { ok: false, error: { code: 'BAD_REQUEST', message: 'Phiếu yêu cầu không ở trạng thái chờ duyệt', status: 400 } }
  }

  const [updated] = await db
    .update(importRequests)
    .set({
      status: 'WAREHOUSE_DIRECTOR_REJECTED',
      warehouseDirectorNote: reason,
      warehouseDirectorActorId: actorId,
      warehouseDirectorActedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(importRequests.id, requestId))
    .returning()

  await logStatusChange(db, {
    entityType: 'import_request',
    entityId: requestId,
    actorId,
    actorRole: 'warehouse_director',
    action: 'REJECT',
    fromStatus: 'PENDING_WAREHOUSE_DIRECTOR',
    toStatus: 'WAREHOUSE_DIRECTOR_REJECTED',
    reason,
  })

  return updated
}
