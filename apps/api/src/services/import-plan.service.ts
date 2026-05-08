import { db } from '../db'
import {
  importPlans,
  importPlanItems,
  supplierProducts,
  products,
  suppliers,
  users,
} from '../db/schema'
import { eq, and, sql, desc, ilike } from 'drizzle-orm'
import { logStatusChange } from './status-history.service'

export async function generatePlanCode(trx: any): Promise<string> {
  const now = new Date()
  const yearMonth = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`
  const prefix = `KH-${yearMonth}-`
  const result = await trx
    .select({ count: sql<number>`count(*)` })
    .from(importPlans)
    .where(ilike(importPlans.planCode, `${prefix}%`))
  const count = Number(result[0]?.count || 0)
  const nextNumber = String(count + 1).padStart(4, '0')
  return `${prefix}${nextNumber}`
}

export async function createPlan(staffId: string, data: any) {
  return await db.transaction(async (trx: any) => {
    for (const item of data.items) {
      const sp = await trx
        .select()
        .from(supplierProducts)
        .where(
          and(
            eq(supplierProducts.productId, item.productId),
            eq(supplierProducts.supplierId, item.supplierId),
            eq(supplierProducts.isActive, true)
          )
        )
        .limit(1)
      if (sp.length === 0) {
        throw {
          ok: false,
          error: {
            code: 'INVALID_SUPPLIER_PRODUCT',
            message: `Sản phẩm ${item.productId} không thuộc nhà cung cấp ${item.supplierId}`,
            status: 422,
          },
        }
      }
    }

    const planCode = await generatePlanCode(trx)
    const [plan] = await trx
      .insert(importPlans)
      .values({
        planCode,
        qualityStaffId: staffId,
        warehouseId: data.warehouseId,
        expectedDate: new Date(data.expectedDate),
        periodNote: data.periodNote,
        status: 'DRAFT',
      })
      .returning()

    const itemsToInsert = data.items.map((item: any) => ({
      planId: plan.id,
      productId: item.productId,
      supplierId: item.supplierId,
      quantity: item.quantity,
      expectedPrice: item.expectedPrice,
      notes: item.notes,
    }))
    await trx.insert(importPlanItems).values(itemsToInsert)

    await logStatusChange(trx, {
      entityType: 'import_plan',
      entityId: plan.id,
      actorId: staffId,
      actorRole: 'quality_management_staff',
      action: 'CREATE',
      fromStatus: null,
      toStatus: 'DRAFT',
    })

    return plan
  })
}

export async function submitPlan(planId: string, staffId: string) {
  return await db.transaction(async (trx: any) => {
    const [plan] = await trx.select().from(importPlans).where(eq(importPlans.id, planId)).limit(1)
    if (!plan) {
      throw { ok: false, error: { code: 'NOT_FOUND', message: 'Không tìm thấy kế hoạch', status: 404 } }
    }
    if (plan.qualityStaffId !== staffId) {
      throw { ok: false, error: { code: 'FORBIDDEN', message: 'Chỉ người tạo kế hoạch mới có thể gửi duyệt', status: 403 } }
    }
    if (plan.status !== 'DRAFT') {
      throw { ok: false, error: { code: 'BAD_REQUEST', message: 'Kế hoạch không ở trạng thái DRAFT', status: 400 } }
    }

    const [updatedPlan] = await trx
      .update(importPlans)
      .set({ status: 'PENDING_ACCOUNTING', updatedAt: new Date() })
      .where(eq(importPlans.id, planId))
      .returning()

    await logStatusChange(trx, {
      entityType: 'import_plan',
      entityId: planId,
      actorId: staffId,
      actorRole: 'quality_management_staff',
      action: 'SUBMIT',
      fromStatus: 'DRAFT',
      toStatus: 'PENDING_ACCOUNTING',
    })

    return updatedPlan
  })
}

export async function listPlans(
  filters: { status?: string; search?: string; limit: number; offset: number },
  userId: string,
  role: string
) {
  let query = db
    .select({
      id: importPlans.id,
      planCode: importPlans.planCode,
      qualityStaffId: importPlans.qualityStaffId,
      creatorName: users.fullName,
      warehouseId: importPlans.warehouseId,
      expectedDate: importPlans.expectedDate,
      periodNote: importPlans.periodNote,
      status: importPlans.status,
      createdAt: importPlans.createdAt,
      updatedAt: importPlans.updatedAt,
    })
    .from(importPlans)
    .innerJoin(users, eq(importPlans.qualityStaffId, users.id))

  let countQuery = db
    .select({ count: sql<number>`count(*)` })
    .from(importPlans)
    .innerJoin(users, eq(importPlans.qualityStaffId, users.id))

  const conditions: any[] = []
  if (role === 'quality_management_staff') {
    conditions.push(eq(importPlans.qualityStaffId, userId))
  }
  if (filters.status) conditions.push(eq(importPlans.status, filters.status))
  if (filters.search) conditions.push(ilike(importPlans.planCode, `%${filters.search}%`))

  if (conditions.length > 0) {
    const whereClause = and(...conditions)
    query = (query as any).where(whereClause)
    countQuery = (countQuery as any).where(whereClause)
  }

  const [totalResult] = await countQuery
  const plans = await (query as any)
    .orderBy(desc(importPlans.createdAt))
    .limit(filters.limit)
    .offset(filters.offset)

  return { plans, total: Number(totalResult?.count || 0) }
}

export async function getPlanDetail(planId: string) {
  const [plan] = await db
    .select({
      id: importPlans.id,
      planCode: importPlans.planCode,
      qualityStaffId: importPlans.qualityStaffId,
      creatorName: users.fullName,
      warehouseId: importPlans.warehouseId,
      expectedDate: importPlans.expectedDate,
      periodNote: importPlans.periodNote,
      status: importPlans.status,
      createdAt: importPlans.createdAt,
      updatedAt: importPlans.updatedAt,
    })
    .from(importPlans)
    .innerJoin(users, eq(importPlans.qualityStaffId, users.id))
    .where(eq(importPlans.id, planId))
    .limit(1)

  if (!plan) {
    throw { ok: false, error: { code: 'NOT_FOUND', message: 'Không tìm thấy kế hoạch', status: 404 } }
  }

  const items = await db
    .select({
      id: importPlanItems.id,
      productId: importPlanItems.productId,
      productName: products.name,
      supplierId: importPlanItems.supplierId,
      supplierName: suppliers.name,
      quantity: importPlanItems.quantity,
      expectedPrice: importPlanItems.expectedPrice,
      notes: importPlanItems.notes,
    })
    .from(importPlanItems)
    .innerJoin(products, eq(importPlanItems.productId, products.id))
    .innerJoin(suppliers, eq(importPlanItems.supplierId, suppliers.id))
    .where(eq(importPlanItems.planId, planId))

  return { plan, items }
}

export async function approvePlan(planId: string, actorId: string) {
  return await db.transaction(async (trx: any) => {
    const [plan] = await trx.select().from(importPlans).where(eq(importPlans.id, planId)).limit(1)
    if (!plan) {
      throw { ok: false, error: { code: 'NOT_FOUND', message: 'Kế hoạch không tồn tại', status: 404 } }
    }
    if (plan.status !== 'PENDING_ACCOUNTING') {
      throw { ok: false, error: { code: 'BAD_REQUEST', message: 'Kế hoạch không ở trạng thái chờ kế toán duyệt', status: 400 } }
    }

    const [updatedPlan] = await trx
      .update(importPlans)
      .set({
        status: 'ACCOUNTING_APPROVED',
        accountingActorId: actorId,
        accountingActedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(importPlans.id, planId))
      .returning()

    await logStatusChange(trx, {
      entityType: 'import_plan',
      entityId: planId,
      actorId,
      actorRole: 'accounting_staff',
      action: 'ACCOUNTING_APPROVE',
      fromStatus: 'PENDING_ACCOUNTING',
      toStatus: 'ACCOUNTING_APPROVED',
    })

    const { createFromPlan } = await import('./import-request.service')
    const request = await createFromPlan(planId, actorId, trx)
    return { plan: updatedPlan, request }
  })
}

export async function rejectPlan(planId: string, actorId: string, reason: string) {
  if (!reason || reason.trim().length < 5) {
    throw { ok: false, error: { code: 'BAD_REQUEST', message: 'Lý do từ chối phải có ít nhất 5 ký tự', status: 400 } }
  }

  return await db.transaction(async (trx: any) => {
    const [plan] = await trx.select().from(importPlans).where(eq(importPlans.id, planId)).limit(1)
    if (!plan) {
      throw { ok: false, error: { code: 'NOT_FOUND', message: 'Kế hoạch không tồn tại', status: 404 } }
    }
    if (plan.status !== 'PENDING_ACCOUNTING') {
      throw { ok: false, error: { code: 'BAD_REQUEST', message: 'Kế hoạch không ở trạng thái chờ kế toán duyệt', status: 400 } }
    }

    const [updatedPlan] = await trx
      .update(importPlans)
      .set({
        status: 'ACCOUNTING_REJECTED',
        accountingNote: reason,
        accountingActorId: actorId,
        accountingActedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(importPlans.id, planId))
      .returning()

    await logStatusChange(trx, {
      entityType: 'import_plan',
      entityId: planId,
      actorId,
      actorRole: 'accounting_staff',
      action: 'ACCOUNTING_REJECT',
      fromStatus: 'PENDING_ACCOUNTING',
      toStatus: 'ACCOUNTING_REJECTED',
      reason,
    })

    return updatedPlan
  })
}
