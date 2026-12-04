import { z } from 'zod';

export const OUTLET_FILTER_STATUSES = ['UPCOMING', 'ACTIVE', 'TEMPORARILY_CLOSED', 'CLOSED', 'all'] as const;

/** The list filters, as they appear in the address bar. Anything invalid is dropped. */
export const outletSearchSchema = z.object({
  page: z.coerce.number().int().min(1).optional().catch(undefined),
  search: z.string().optional().catch(undefined),
  status: z.enum(OUTLET_FILTER_STATUSES).optional().catch(undefined),
});
export type OutletFilters = z.infer<typeof outletSearchSchema>;

const name = z.string().trim().min(2, 'At least 2 characters').max(120, 'At most 120 characters');

export const createOutletFormSchema = z.object({
  name,
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{2,10}$/, '2 to 10 letters or digits'),
  status: z.enum(['UPCOMING', 'ACTIVE']),
});
export type CreateOutletFormValues = z.infer<typeof createOutletFormSchema>;

export const renameOutletFormSchema = z.object({ name });
export type RenameOutletFormValues = z.infer<typeof renameOutletFormSchema>;

/** The same account rules the backend enforces, so mistakes show before the request. */
export const USERNAME_RULE = /^[a-z0-9][a-z0-9._-]{2,59}$/;

export const newManagerFormSchema = z.object({
  name,
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(254),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(USERNAME_RULE, '3 to 60 characters: a-z, 0-9, dot, dash, underscore'),
  password: z.string().min(8, 'At least 8 characters').max(72, 'At most 72 characters'),
});
export type NewManagerFormValues = z.infer<typeof newManagerFormSchema>;

export const existingManagerFormSchema = z.object({
  existing_username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(USERNAME_RULE, '3 to 60 characters: a-z, 0-9, dot, dash, underscore'),
});
export type ExistingManagerFormValues = z.infer<typeof existingManagerFormSchema>;

export const detailSearchSchema = z.object({
  tab: z.enum(['overview', 'managers', 'catalog']).optional().catch(undefined),
});
export type DetailTab = NonNullable<z.infer<typeof detailSearchSchema>['tab']>;
