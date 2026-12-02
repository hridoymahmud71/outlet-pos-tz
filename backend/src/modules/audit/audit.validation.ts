import * as yup from 'yup';
import { paginationQuerySchema } from '../../utils/pagination.utils';
import { SLUG_PATTERN } from '../../utils/slug.utils';

const day = yup
  .string()
  .matches(/^\d{4}-\d{2}-\d{2}$/, 'must be a date like 2026-03-31');

export const outletSlugParamSchema = yup.object({
  outletSlug: yup.string().matches(SLUG_PATTERN).max(80).required(),
});

export const listAuditQuerySchema = paginationQuerySchema.shape({
  event_type: yup.string().trim().max(60).optional(),
  entity_type: yup.string().trim().max(40).optional(),
  entity_id: yup.string().trim().max(80).optional(),
  /** HQ list only: narrow to one outlet. */
  outlet: yup.string().matches(SLUG_PATTERN).max(80).optional(),
  /** Inclusive days, UTC. */
  from: day.optional(),
  to: day.optional(),
});

export type ListAuditQuery = yup.InferType<typeof listAuditQuerySchema>;
