import * as yup from 'yup';
import { paginationQuerySchema } from '../../utils/pagination.utils';
import { SLUG_PATTERN } from '../../utils/slug.utils';
import { moneySchema } from '../../utils/validation.utils';

export const assignmentParamsSchema = yup.object({
  outletSlug: yup.string().matches(SLUG_PATTERN).max(80).required(),
  productSlug: yup.string().matches(SLUG_PATTERN).max(120).required(),
});

export const outletSlugOnlyParamSchema = yup.object({
  outletSlug: yup.string().matches(SLUG_PATTERN).max(80).required(),
});

/** PUT replaces the assignment: a missing price_override means "use the base price". */
export const assignProductSchema = yup.object({
  price_override: moneySchema().nullable().default(null),
  is_active: yup.boolean().default(true),
});

export const listCatalogQuerySchema = paginationQuerySchema.shape({
  category: yup.string().trim().max(60).optional(),
});

export const listAssignmentsQuerySchema = paginationQuerySchema;

export type AssignProductInput = yup.InferType<typeof assignProductSchema>;
export type ListCatalogQuery = yup.InferType<typeof listCatalogQuerySchema>;
export type ListAssignmentsQuery = yup.InferType<typeof listAssignmentsQuerySchema>;
