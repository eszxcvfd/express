import { z } from 'zod'

export const ModuleSchema = z.object({
  id: z.string().uuid(),
  slug: z.string().regex(/^[a-z0-9-]+$/),
  displayNameVi: z.string(),
  navOrder: z.number(),
  enabled: z.boolean(),
  routePath: z.string(),
  createdAt: z.union([z.string().datetime(), z.date()]),
})

export const CreateModuleSchema = ModuleSchema.omit({ 
  id: true, 
  enabled: true, 
  createdAt: true 
})

export const UpdateModuleSchema = CreateModuleSchema.partial()
