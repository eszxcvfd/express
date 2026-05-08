import { db } from '../db'
import { modules } from '../db/schema'
import { asc, eq, sql, or, like, and } from 'drizzle-orm'
import { publishEvent } from '../events/publisher'
import { CreateModuleSchema, UpdateModuleSchema } from '@wms/shared'
import { z } from 'zod'

export type CreateModuleInput = z.infer<typeof CreateModuleSchema>
export type UpdateModuleInput = z.infer<typeof UpdateModuleSchema>

export interface ServiceActor {
  id: string
  name: string
  role?: string
}

export class ModuleService {
  async listModules(query: { page?: number; limit?: number; search?: string; isActive?: boolean } = {}) {
    const { page = 1, limit = 20, search, isActive } = query
    const offset = (page - 1) * limit

    const { modules: modulesQuery } = db.query
    
    // In findMany, we can use 'where' and 'limit'/'offset'
    // For simplicity, we'll use the 'findMany' syntax which is easier for basic filtering
    
    const whereConditions: any[] = []
    
    // We need to import 'or', 'like', 'and' from drizzle-orm if we use them
    // But since I'm already inside the file, I'll check imports
    
    const results = await db.query.modules.findMany({
      where: (modules, { or, like, and, eq }) => {
        const conditions = []
        if (search) {
          conditions.push(or(like(modules.slug, `%${search}%`), like(modules.displayNameVi, `%${search}%`)))
        }
        if (typeof isActive !== 'undefined') {
          conditions.push(eq(modules.enabled, isActive ? 1 : 0))
        }
        return conditions.length > 0 ? and(...conditions) : undefined
      },
      orderBy: [asc(modules.navOrder)],
      limit,
      offset,
    })

    const [{ count: total }] = await db
      .select({ count: sql<number>`count(*)` })
      .from(modules)
      .where((modules) => {
        const conditions = []
        if (search) {
          conditions.push(or(like(modules.slug, `%${search}%`), like(modules.displayNameVi, `%${search}%`)))
        }
        if (typeof isActive !== 'undefined') {
          conditions.push(eq(modules.enabled, isActive ? 1 : 0))
        }
        return conditions.length > 0 ? and(...conditions) : undefined
      })

    return {
      data: results,
      meta: {
        total: Number(total),
        page,
        limit,
        totalPages: Math.ceil(Number(total) / limit),
      }
    }
  }

  async getModuleBySlug(slug: string) {
    const { modules: query } = db.query
    return await query.findFirst({
      where: eq(modules.slug, slug),
    })
  }

  async createModule(data: CreateModuleInput, actor?: ServiceActor) {
    // Check for duplicate slug
    const existing = await this.getModuleBySlug(data.slug)
    if (existing) {
      const error = new Error('Mã mô-đun đã tồn tại')
      ;(error as any).code = 'SLUG_EXISTS'
      throw error
    }

    const [newModule] = await db
      .insert(modules)
      .values({
        ...data,
        enabled: data.enabled ? 1 : 0,
      })
      .returning()

    // Emit record.created event
    await publishEvent({
      eventType: 'record.created',
      payload: newModule,
      actor,
      metadata: { table: 'modules' },
    })

    return newModule
  }

  async updateModule(slug: string, data: UpdateModuleInput, actor?: ServiceActor) {
    const existing = await this.getModuleBySlug(slug)
    if (!existing) {
      throw new Error('Không tìm thấy mô-đun')
    }

    const [updatedModule] = await db
      .update(modules)
      .set({
        ...data,
        enabled: typeof data.enabled !== 'undefined' ? (data.enabled ? 1 : 0) : undefined
      })
      .where(eq(modules.slug, slug))
      .returning()

    // Emit record.updated event
    await publishEvent({
      eventType: 'record.updated',
      payload: {
        before: existing,
        after: updatedModule,
      },
      actor,
      metadata: { table: 'modules' },
    })

    return updatedModule
  }

  async deleteModule(slug: string, actor?: ServiceActor) {
    const existing = await this.getModuleBySlug(slug)
    if (!existing) {
      throw new Error('Không tìm thấy mô-đun')
    }

    await db.delete(modules).where(eq(modules.slug, slug))

    await publishEvent({
      eventType: 'record.deleted',
      payload: existing,
      actor,
      metadata: { table: 'modules' },
    })
  }
}

export const moduleService = new ModuleService()
