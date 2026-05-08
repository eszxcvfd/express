import { db } from '../db'
import { auditEntries } from '../db/schema'
import { eq, and, asc, desc, sql, or, ilike } from 'drizzle-orm'

export class AuditService {
  async listAuditEntries(table: string, recordId: string) {
    const { auditEntries: query } = db.query
    return await query.findMany({
      where: and(
        eq(auditEntries.recordTable, table),
        eq(auditEntries.recordId, recordId)
      ),
      orderBy: [asc(auditEntries.createdAt)],
    })
  }

  async createAuditEntry(data: {
    recordId: string
    recordTable: string
    actorId: string
    actorName: string
    actionType: string
    diff?: any
  }) {
    return await db.insert(auditEntries).values(data).returning()
  }

  async listAllAuditEntries(options: { 
    limit?: number; 
    offset?: number;
    actorId?: string;
    actionType?: string;
    dateFrom?: string;
    dateTo?: string;
  } = {}) {
    const limit = options.limit || 50
    const offset = options.offset || 0

    const conditions = []
    const actorId = options.actorId && options.actorId !== 'undefined' ? options.actorId : undefined
    const actionType = options.actionType && options.actionType !== 'undefined' ? options.actionType : undefined
    const dateFrom = options.dateFrom && options.dateFrom !== 'undefined' ? options.dateFrom : undefined
    const dateTo = options.dateTo && options.dateTo !== 'undefined' ? options.dateTo : undefined

    if (actorId) {
      conditions.push(
        or(
          ilike(auditEntries.actorName, `%${actorId}%`),
          eq(auditEntries.actorId, actorId)
        )
      )
    }
    if (actionType) conditions.push(eq(auditEntries.actionType, actionType))
    if (dateFrom) conditions.push(sql`${auditEntries.createdAt} >= ${dateFrom}`)
    if (dateTo) {
      const dateToStr = dateTo.includes('T') ? dateTo : `${dateTo} 23:59:59.999`
      conditions.push(sql`${auditEntries.createdAt} <= ${dateToStr}`)
    }

    const where = conditions.length > 0 ? and(...conditions) : undefined

    const [entries, totalResult] = await Promise.all([
      db.query.auditEntries.findMany({
        where,
        limit,
        offset,
        orderBy: [desc(auditEntries.createdAt)],
      }),
      db.select({ count: sql<number>`count(*)` })
        .from(auditEntries)
        .where(where)
    ])

    return {
      entries,
      total: Number(totalResult[0]?.count || 0)
    }
  }
}

export const auditService = new AuditService()
