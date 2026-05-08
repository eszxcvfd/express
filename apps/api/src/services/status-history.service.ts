import { statusHistory } from '../db/schema'

type DB = Parameters<typeof statusHistory._.inferInsert extends any ? any : any>[0]

/**
 * Ghi lại lịch sử thay đổi trạng thái của các thực thể trong quy trình đặt hàng.
 * Được dùng chung bởi ImportPlanService, ImportRequestService và PurchaseOrderService.
 */
export async function logStatusChange(
  db: any,
  params: {
    entityType: string
    entityId: string
    actorId?: string
    actorRole?: string
    action: string
    fromStatus: string | null | undefined
    toStatus: string
    reason?: string
  }
) {
  await db.insert(statusHistory).values({
    entityType: params.entityType,
    entityId: params.entityId,
    actorId: params.actorId,
    actorRole: params.actorRole,
    action: params.action,
    fromStatus: params.fromStatus ?? undefined,
    toStatus: params.toStatus,
    reason: params.reason,
  })
}
