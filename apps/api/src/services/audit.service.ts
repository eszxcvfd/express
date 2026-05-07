import { db } from '../db'
import { auditEntries } from '../db/schema'
import { eq, and, asc } from 'drizzle-orm'

export class AuditService {
  async listAuditEntries(table: string, recordId: string) {
    return await db.query.auditEntries.findMany({
      where: and(
        eq(auditEntries.recordTable, table),
        eq(auditEntries.recordId, recordId)
      ),
      orderBy: [asc(auditEntries.createdAt)],
    })
  }
}

export const auditService = new AuditService()
