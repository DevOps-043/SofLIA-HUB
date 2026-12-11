import { z } from 'zod';

export const preparationDeliverySchema = z.object({
  status: z.enum(['ready', 'missing', 'modified', 'unavailable']),
  prepared_at: z.string().datetime({ offset: true }).nullable(),
  source_revision: z.number().int().positive().max(Number.MAX_SAFE_INTEGER).nullable(),
  preparation_revision: z.number().int().positive().max(Number.MAX_SAFE_INTEGER).nullable(),
}).strict();
export type PreparationDelivery = z.infer<typeof preparationDeliverySchema>;
