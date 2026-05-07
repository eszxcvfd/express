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
    return await db.query.modules.findMany({
      orderBy: [asc(modules.navOrder)],
    })
  }

  async getModuleBySlug(slug: string) {
    return await db.query.modules.findFirst({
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
        enabled: true,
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
      .set(data)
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
}

export const moduleService = new ModuleService()
