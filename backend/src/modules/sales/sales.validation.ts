import * as yup from 'yup';
import { PAYMENT_METHOD, SALE_STATUS } from '../../constants/status.constant';
import { paginationQuerySchema } from '../../utils/pagination.utils';
import { SLUG_PATTERN } from '../../utils/slug.utils';
import { daySchema, timeZoneSchema } from '../../utils/validation.utils';

export const outletSlugParamSchema = yup.object({
  outletSlug: yup.string().matches(SLUG_PATTERN).max(80).required(),
});

export const receiptParamsSchema = yup.object({
  outletSlug: yup.string().matches(SLUG_PATTERN).max(80).required(),
  receiptNo: yup.number().typeError('receipt number must be a number').integer().min(1).required(),
});

export const createSaleSchema = yup.object({
  payment_method: yup
    .string()
    .oneOf(Object.values(PAYMENT_METHOD))
    .required(),
  items: yup
    .array()
    .of(
      yup.object({
        product_slug: yup.string().matches(SLUG_PATTERN).max(120).required(),
        quantity: yup.number().typeError('quantity must be a number').integer().min(1).max(999).required(),
      })
    )
    .min(1, 'A sale needs at least one item')
    .max(50, 'A sale can have at most 50 lines')
    .required(),
});

export const voidSaleSchema = yup.object({
  reason: yup.string().trim().min(3).max(255).required(),
});

const day = daySchema();

export const listSalesQuerySchema = paginationQuerySchema.shape({
  status: yup.string().oneOf(Object.values(SALE_STATUS)).optional(),
  payment_method: yup.string().oneOf(Object.values(PAYMENT_METHOD)).optional(),
  /** Inclusive days, counted in `tz` (the viewer's time zone), else in BUSINESS_TZ. */
  from: day.optional(),
  to: day.optional(),
  tz: timeZoneSchema().optional(),
});

export type CreateSaleInput = yup.InferType<typeof createSaleSchema>;
export type VoidSaleInput = yup.InferType<typeof voidSaleSchema>;
export type ListSalesQuery = yup.InferType<typeof listSalesQuerySchema>;
