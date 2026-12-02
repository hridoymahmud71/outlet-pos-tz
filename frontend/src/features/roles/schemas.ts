import { z } from 'zod';

export const roleFormSchema = z.object({
  name: z.string().trim().min(2, 'At least 2 characters').max(80, 'At most 80 characters'),
  permissions: z.array(z.string()).min(1, 'Choose at least one permission'),
});
export type RoleFormValues = z.infer<typeof roleFormSchema>;
