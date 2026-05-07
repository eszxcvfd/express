import { describe, it, expect, vi, beforeEach } from 'vitest'
import { AuditService } from '../../src/services/audit.service'

const { mockDb } = vi.hoisted(() => ({
  mockDb: {
    query: {
      auditEntries: {
        findMany: vi.fn(),
      },
    },
  }
}))

vi.mock('../../src/db', () => ({
  db: mockDb,
}))

import { db } from '../../src/db'

describe('AuditService', () => {
  let service: AuditService

  beforeEach(() => {
    vi.clearAllMocks()
    service = new AuditService()
  })

  it('listAuditEntries should return audit entries', async () => {
    const mockEntries = [{ id: '1', recordTable: 'users' }]
    ;(db.query.auditEntries.findMany as any).mockResolvedValue(mockEntries)

    const result = await service.listAuditEntries('users', '1')

    expect(result).toEqual(mockEntries)
    expect(db.query.auditEntries.findMany).toHaveBeenCalled()
  })
})
