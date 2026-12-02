import { z } from 'zod';

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/** The list filters, as they appear in the address bar. Anything invalid is dropped. */
export const saleSearchSchema = z.object({
  page: z.coerce.number().int().min(1).optional().catch(undefined),
  search: z.string().optional().catch(undefined),
  status: z.enum(['COMPLETED', 'VOIDED']).optional().catch(undefined),
  payment_method: z.enum(['CASH', 'CARD']).optional().catch(undefined),
  from: day.optional().catch(undefined),
  to: day.optional().catch(undefined),
});
export type SaleFilters = z.infer<typeof saleSearchSchema>;

/** True when both days are set and the range runs backwards. */
export const isBackwards = (filters: Pick<SaleFilters, 'from' | 'to'>) =>
  !!filters.from && !!filters.to && filters.from > filters.to;

export const voidFormSchema = z.object({
  reason: z.string().trim().min(3, 'Say why, in at least 3 characters').max(255, 'At most 255 characters'),
});
export type VoidFormValues = z.infer<typeof voidFormSchema>;
