import { z } from 'zod';

/** The till filters, as they appear in the address bar. Anything invalid is dropped. */
export const posSearchSchema = z.object({
  search: z.string().optional().catch(undefined),
  category: z.string().optional().catch(undefined),
});
export type PosFilters = z.infer<typeof posSearchSchema>;
