import { z } from 'zod';

export const assignmentFormSchema = z.object({
  /** Empty means "use the base price". */
  price_override: z.union([
    z.literal(''),
    z.string().trim().regex(/^\d{1,10}(\.\d{1,2})?$/, 'Enter an amount like 1850 or 1850.50'),
  ]),
  is_active: z.boolean(),
});
export type AssignmentFormValues = z.infer<typeof assignmentFormSchema>;

export const toAssignInput = (values: AssignmentFormValues) => ({
  price_override: values.price_override || null,
  is_active: values.is_active,
});
