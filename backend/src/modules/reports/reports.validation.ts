import * as yup from 'yup';
import { SLUG_PATTERN } from '../../utils/slug.utils';
import { daySchema } from '../../utils/validation.utils';

const day = daySchema();

export const outletSlugParamSchema = yup.object({
  outletSlug: yup.string().matches(SLUG_PATTERN).max(80).required(),
});

/** Days are business days (BUSINESS_TZ), both ends included. Default: the last 30 days. */
const rangeFields = {
  from: day.optional(),
  to: day.optional(),
  /** yes = skip the cache and recompute now. */
  fresh: yup.string().oneOf(['yes', 'no']).optional(),
};

export const revenueQuerySchema = yup.object(rangeFields);

export const topProductsQuerySchema = yup.object({
  ...rangeFields,
  limit: yup.number().typeError('limit must be a number').integer().min(1).max(20).default(5),
});

export const outletSummaryQuerySchema = yup.object(rangeFields);

export type RangeQuery = yup.InferType<typeof revenueQuerySchema>;
export type TopProductsQuery = yup.InferType<typeof topProductsQuerySchema>;
