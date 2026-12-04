import { z } from 'zod';

export const USER_ACTIVE_FILTERS = ['yes', 'no'] as const;

/** The list filters, as they appear in the address bar. Anything invalid is dropped. */
export const userSearchSchema = z.object({
  page: z.coerce.number().int().min(1).optional().catch(undefined),
  search: z.string().optional().catch(undefined),
  is_active: z.enum(USER_ACTIVE_FILTERS).optional().catch(undefined),
});
export type UserFilters = z.infer<typeof userSearchSchema>;

const name = z.string().trim().min(2, 'At least 2 characters').max(120, 'At most 120 characters');
const email = z.string().trim().max(254, 'At most 254 characters').email('Enter a valid email address');
const password = z
  .string()
  .min(8, 'At least 8 characters')
  .max(72, 'At most 72 characters');

export const createUserFormSchema = z.object({
  name,
  email,
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9][a-z0-9._-]{2,59}$/, '3 to 60 characters: a-z, 0-9, dot, dash, underscore'),
  password,
  role_slugs: z.array(z.string()),
});
export type CreateUserFormValues = z.infer<typeof createUserFormSchema>;

/** On edit the password is optional: empty means "keep the current one". */
export const editUserFormSchema = z.object({
  name,
  email,
  password: z.union([z.literal(''), password]),
  is_active: z.boolean(),
});
export type EditUserFormValues = z.infer<typeof editUserFormSchema>;
