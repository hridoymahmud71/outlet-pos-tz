import * as yup from 'yup';
import { PRODUCT_STATUS } from '../../constants/status.constant';
import { paginationQuerySchema } from '../../utils/pagination.utils';
import { SLUG_PATTERN } from '../../utils/slug.utils';
import { moneySchema } from '../../utils/validation.utils';

const SKU_PATTERN = /^[A-Z0-9][A-Z0-9._-]{1,39}$/;
const BARCODE_PATTERN = /^[A-Za-z0-9-]{4,40}$/;

export const productSlugParamSchema = yup.object({
  productSlug: yup.string().matches(SLUG_PATTERN).max(120).required(),
});

export const createProductSchema = yup.object({
  name: yup.string().trim().min(2).max(160).required(),
  /** Stock keeping unit, unique, stored uppercase. Does not change later. */
  sku: yup
    .string()
    .trim()
    .uppercase()
    .matches(SKU_PATTERN, 'sku must be 2-40 characters: A-Z, 0-9, dot, dash, underscore')
    .required(),
  barcode: yup
    .string()
    .trim()
    .matches(BARCODE_PATTERN, 'barcode must be 4-40 letters, digits or dashes')
    .nullable()
    .default(null),
  category: yup.string().trim().min(2).max(60).required(),
  description: yup.string().trim().max(2000).nullable().default(null),
  base_price: moneySchema().required(),
  status: yup
    .string()
    .oneOf([PRODUCT_STATUS.UPCOMING, PRODUCT_STATUS.ACTIVE])
    .default(PRODUCT_STATUS.UPCOMING),
});

export const updateProductSchema = yup
  .object({
    name: yup.string().trim().min(2).max(160).optional(),
    barcode: yup
      .string()
      .trim()
      .matches(BARCODE_PATTERN, 'barcode must be 4-40 letters, digits or dashes')
      .nullable()
      .optional(),
    category: yup.string().trim().min(2).max(60).optional(),
    description: yup.string().trim().max(2000).nullable().optional(),
    base_price: moneySchema().optional(),
  })
  .test(
    'at-least-one',
    'Provide at least one field to change',
    (value) => Object.values(value).some((field) => field !== undefined)
  );

export const changeProductStatusSchema = yup.object({
  status: yup.string().oneOf(Object.values(PRODUCT_STATUS)).required(),
});

export const listProductsQuerySchema = paginationQuerySchema.shape({
  category: yup.string().trim().max(60).optional(),
  /** One status, or "all". Default hides DISCONTINUED products. */
  status: yup
    .string()
    .oneOf([...Object.values(PRODUCT_STATUS), 'all'])
    .optional(),
});

export type CreateProductInput = yup.InferType<typeof createProductSchema>;
export type UpdateProductInput = yup.InferType<typeof updateProductSchema>;
export type ListProductsQuery = yup.InferType<typeof listProductsQuerySchema>;
