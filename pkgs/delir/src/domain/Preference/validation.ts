import { z } from 'zod'

const preferenceSchema = z.strictObject({
  editor: z.strictObject({ language: z.enum(['ja', 'en']), audioVolume: z.number().min(0).max(100) }).optional(),
  develop: z.strictObject({ pluginDirs: z.array(z.string()).optional() }).optional(),
  renderer: z.strictObject({ ignoreMissingEffect: z.boolean() }).optional(),
})

export const validateSchema = (obj: unknown): z.ZodError | null => preferenceSchema.safeParse(obj).error ?? null
