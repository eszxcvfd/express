import { db } from '../db'
import { modules } from '../db/schema'
import { asc, eq } from 'drizzle-orm'
import { publishEvent } from '../events/publisher'
import { CreateModuleSchema, UpdateModuleSchema } from '@wms/shared'
import { z } from 'zod'

export type CreateModuleInput = z.infer<typeof CreateModuleSchema>
export type UpdateModuleInput = z.infer<typeof UpdateModuleSchema>

export class ModuleService {
  async listModules() {
    const { modules: query } = db.query
    return await query.findMany({
      orderBy: [asc(modules.navOrder)],
    })
  }

  async getModuleBySlug(slug: string) {
    const { modules: query } = db.query
    return await query.findFirst({
      where: eq(modules.slug, slug),
    })
  }

  async createModule(data: CreateModuleInput) {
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
    })

    return newModule
  }

  async updateModule(slug: string, data: UpdateModuleInput) {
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
    })

    return updatedModule
  }

  async deleteModule(slug: string) {
    const existing = await this.getModuleBySlug(slug)
    if (!existing) {
      throw new Error('Không tìm thấy mô-đun')
    }

    await db.delete(modules).where(eq(modules.slug, slug))

    await publishEvent({
      eventType: 'record.deleted',
      payload: existing,
    })
  }
}

export const moduleService = new ModuleService()
