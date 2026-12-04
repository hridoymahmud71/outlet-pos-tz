import { z } from 'zod';

export const MAX_UNITS = 100_000;

/** The list filters, as they appear in the address bar. Anything invalid is dropped. */
export const inventorySearchSchema = z.object({
  page: z.coerce.number().int().min(1).optional().catch(undefined),
  search: z.string().optional().catch(undefined),
  low_stock: z.enum(['yes', 'no']).optional().catch(undefined),
});
export type InventoryFilters = z.infer<typeof inventorySearchSchema>;

const wholeNumber = (what: string) =>
  z
    .string()
    .trim()
    .regex(/^\d+$/, `${what} must be a whole number`)
    .transform(Number);

/**
 * "Add" or "remove" with a positive quantity, because that is how people think. The form turns it into the
 * signed change the server wants. Removing more than is in stock is refused here, with the reason.
 */
export const adjustFormSchema = (inStock: number) =>
  z
    .object({
      mode: z.enum(['add', 'remove']),
      quantity: wholeNumber('Quantity').pipe(
        z
          .number()
          .min(1, 'At least 1')
          .max(MAX_UNITS, `At most ${MAX_UNITS.toLocaleString('en')}`)
      ),
    })
    .superRefine((value, ctx) => {
      if (value.mode === 'remove' && value.quantity > inStock) {
        ctx.addIssue({
          code: 'custom',
          path: ['quantity'],
          message: inStock === 0 ? 'There is no stock to remove' : `Only ${inStock} in stock`,
        });
      }
    });
export type AdjustFormInput = z.input<ReturnType<typeof adjustFormSchema>>;
export type AdjustFormValues = z.output<ReturnType<typeof adjustFormSchema>>;

/** The signed change the API expects. */
export const toChange = (values: AdjustFormValues) => (values.mode === 'add' ? values.quantity : -values.quantity);

export const thresholdFormSchema = z.object({
  threshold: wholeNumber('Low-stock level').pipe(
    z.number().min(0).max(MAX_UNITS, `At most ${MAX_UNITS.toLocaleString('en')}`)
  ),
});
export type ThresholdFormInput = z.input<typeof thresholdFormSchema>;
export type ThresholdFormValues = z.output<typeof thresholdFormSchema>;
