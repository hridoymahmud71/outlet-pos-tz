import { z } from 'zod';

export const PRODUCT_FILTER_STATUSES = ['UPCOMING', 'ACTIVE', 'INACTIVE', 'DISCONTINUED', 'all'] as const;

/** The list filters, as they appear in the address bar. Anything invalid is dropped. */
export const productSearchSchema = z.object({
  page: z.coerce.number().int().min(1).optional().catch(undefined),
  search: z.string().optional().catch(undefined),
  category: z.string().optional().catch(undefined),
  status: z.enum(PRODUCT_FILTER_STATUSES).optional().catch(undefined),
});
export type ProductFilters = z.infer<typeof productSearchSchema>;

const field = {
  name: z.string().trim().min(2, 'At least 2 characters').max(160, 'At most 160 characters'),
  category: z.string().trim().min(2, 'At least 2 characters').max(60, 'At most 60 characters'),
  barcode: z.union([
    z.literal(''),
    z.string().trim().regex(/^[A-Za-z0-9-]{4,40}$/, '4 to 40 letters, digits or dashes'),
  ]),
  description: z.string().trim().max(2000, 'At most 2000 characters'),
  base_price: z.string().trim().regex(/^\d{1,10}(\.\d{1,2})?$/, 'Enter an amount like 1850 or 1850.50'),
};

const SKU = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]{1,39}$/, '2 to 40 characters: letters, digits, dot, dash, underscore');

/** Both forms share one shape; the SKU and starting status only matter when creating. */
export const createProductFormSchema = z.object({
  ...field,
  sku: SKU,
  status: z.enum(['UPCOMING', 'ACTIVE']),
});
export const editProductFormSchema = z.object({
  ...field,
  sku: z.string(),
  status: z.enum(['UPCOMING', 'ACTIVE']),
});
export type ProductFormValues = z.infer<typeof createProductFormSchema>;

/** The form values as the API expects them: empty optional text becomes null. */
export const toProductPayload = (values: ProductFormValues) => ({
  name: values.name,
  barcode: values.barcode || null,
  category: values.category,
  description: values.description || null,
  base_price: values.base_price,
});
