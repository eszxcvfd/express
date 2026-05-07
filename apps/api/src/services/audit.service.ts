import { db } from '../db'
import { auditEntries } from '../db/schema'
import { eq, and, asc } from 'drizzle-orm'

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
}

export const auditService = new AuditService()
