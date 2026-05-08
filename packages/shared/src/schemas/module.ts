import { z } from 'zod'

export const ModuleSchema = z.object({
  id: z.string().uuid(),
  slug: z.string().regex(/^[a-z0-9-]+$/),
  displayNameVi: z.string(),
  navOrder: z.number(),
  enabled: z.preprocess((val) => {
    if (typeof val === 'number') return val === 1;
    if (typeof val === 'string') return val === '1' || val === 'true';
    return val;
  }, z.boolean()),
  routePath: z.string(),
  category: z.string().optional().nullable(),
  createdAt: z.union([z.string().datetime(), z.date()]),
})

export const CreateModuleSchema = ModuleSchema.omit({ 
  id: true, 
  createdAt: true 
})

export const UpdateModuleSchema = CreateModuleSchema.partial()
