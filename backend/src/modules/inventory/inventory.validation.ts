import * as yup from 'yup';
import { paginationQuerySchema } from '../../utils/pagination.utils';
import { SLUG_PATTERN } from '../../utils/slug.utils';

const MAX_UNITS = 100000;

export const outletSlugParamSchema = yup.object({
  outletSlug: yup.string().matches(SLUG_PATTERN).max(80).required(),
});

export const stockParamsSchema = yup.object({
  outletSlug: yup.string().matches(SLUG_PATTERN).max(80).required(),
  productSlug: yup.string().matches(SLUG_PATTERN).max(120).required(),
});

export const listInventoryQuerySchema = paginationQuerySchema.shape({
  /** yes = only products at or below their low stock threshold. */
  low_stock: yup.string().oneOf(['yes', 'no']).optional(),
});

/** `change` is relative (+5 received, -2 damaged), never an absolute count. */
export const adjustStockSchema = yup
  .object({
    change: yup
      .number()
      .integer()
      .min(-MAX_UNITS)
      .max(MAX_UNITS)
      .notOneOf([0], 'change cannot be 0')
      .optional(),
    low_stock_threshold: yup.number().typeError('low_stock_threshold must be a number').integer().min(0).max(MAX_UNITS).optional(),
  })
  .test(
    'at-least-one',
    'Provide change or low_stock_threshold',
    (value) => value.change !== undefined || value.low_stock_threshold !== undefined
  );

export type ListInventoryQuery = yup.InferType<typeof listInventoryQuerySchema>;
export type AdjustStockInput = yup.InferType<typeof adjustStockSchema>;
