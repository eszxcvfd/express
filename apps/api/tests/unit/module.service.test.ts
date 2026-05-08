import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ModuleService } from '../../src/services/module.service'

// Use vi.hoisted for variables used in vi.mock
const { mockDb } = vi.hoisted(() => ({
  mockDb: {
    query: {
      modules: {
        findMany: vi.fn(),
        findFirst: vi.fn(),
      },
    },
    insert: vi.fn(),
    update: vi.fn(),
    select: vi.fn(),
  }
}))

vi.mock('../../src/db', () => ({
  db: mockDb,
}))

vi.mock('../../src/events/publisher', () => ({
  publishEvent: vi.fn(),
}))

import { db } from '../../src/db'
import { publishEvent } from '../../src/events/publisher'

describe('ModuleService', () => {
  let service: ModuleService

  beforeEach(() => {
    vi.clearAllMocks()
    service = new ModuleService()
  })

  describe('listModules', () => {
    it('should return modules sorted by navOrder', async () => {
      const mockModules = [{ slug: 'a', navOrder: 1 }, { slug: 'b', navOrder: 2 }]
      ;(db.query.modules.findMany as any).mockResolvedValue(mockModules)
      ;(db.select as any).mockReturnValue({
        from: vi.fn().mockReturnThis(),
        where: vi.fn().mockResolvedValue([{ count: 2 }]),
      })

      const result = await service.listModules()

      expect(result.data).toEqual(mockModules)
      expect(result.meta.total).toBe(2)
      expect(db.query.modules.findMany).toHaveBeenCalled()
    })
  })

  describe('createModule', () => {
    it('should create a module and publish an event', async () => {
      const input = {
        slug: 'test-module',
        displayNameVi: 'Test Module',
        navOrder: 1,
        routePath: '/test',
      }
      const mockNewModule = { ...input, id: 'uuid', enabled: true, createdAt: new Date() }
      
      ;(db.query.modules.findFirst as any).mockResolvedValue(null)
      
      const returningMock = vi.fn().mockResolvedValue([mockNewModule])
      ;(db.insert as any).mockReturnValue({
        values: vi.fn().mockReturnThis(),
        returning: returningMock
      })

      const result = await service.createModule(input)

      expect(result).toEqual(mockNewModule)
      expect(publishEvent).toHaveBeenCalledWith({
        eventType: 'record.created',
        payload: mockNewModule,
        actor: undefined,
        metadata: { table: 'modules' },
      })
    })

    it('should throw if slug already exists', async () => {
      const input = {
        slug: 'existing',
        displayNameVi: 'Existing',
        navOrder: 1,
        routePath: '/existing',
      }
      
      ;(db.query.modules.findFirst as any).mockResolvedValue({ slug: 'existing' })

      await expect(service.createModule(input)).rejects.toThrow('Mã mô-đun đã tồn tại')
    })
  })

  describe('updateModule', () => {
    it('should update a module and publish an event', async () => {
      const slug = 'test-module'
      const data = { displayNameVi: 'Updated' }
      const mockExisting = { slug, displayNameVi: 'Old', navOrder: 1, routePath: '/test' }
      const mockUpdated = { ...mockExisting, ...data }

      ;(db.query.modules.findFirst as any).mockResolvedValue(mockExisting)
      
      const returningMock = vi.fn().mockResolvedValue([mockUpdated])
      ;(db.update as any).mockReturnValue({
        set: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        returning: returningMock
      })

      const result = await service.updateModule(slug, data)

      expect(result).toEqual(mockUpdated)
      expect(publishEvent).toHaveBeenCalledWith({
        eventType: 'record.updated',
        payload: {
          before: mockExisting,
          after: mockUpdated,
        },
        actor: undefined,
        metadata: { table: 'modules' },
      })
    })

    it('should throw if module not found', async () => {
      ;(db.query.modules.findFirst as any).mockResolvedValue(null)

      await expect(service.updateModule('non-existent', { displayNameVi: 'x' })).rejects.toThrow('Không tìm thấy mô-đun')
    })
  })
})
