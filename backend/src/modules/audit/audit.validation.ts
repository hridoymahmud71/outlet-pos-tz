import * as yup from 'yup';
import { paginationQuerySchema } from '../../utils/pagination.utils';
import { SLUG_PATTERN } from '../../utils/slug.utils';
import { daySchema, timeZoneSchema } from '../../utils/validation.utils';

const day = daySchema();

export const outletSlugParamSchema = yup.object({
  outletSlug: yup.string().matches(SLUG_PATTERN).max(80).required(),
});

export const listAuditQuerySchema = paginationQuerySchema
  .shape({
  event_type: yup.string().trim().max(60).optional(),
  entity_type: yup.string().trim().max(40).optional(),
  entity_id: yup.string().trim().max(80).optional(),
  /** HQ list only: narrow to one outlet. */
  outlet: yup.string().matches(SLUG_PATTERN).max(80).optional(),
  /** HQ list only: yes = only head-office events (no outlet). Not together with `outlet`. */
  hq: yup.string().oneOf(['yes']).optional(),
  /** Inclusive days, counted in `tz` (the viewer's time zone), else in BUSINESS_TZ. */
  from: day.optional(),
  to: day.optional(),
  tz: timeZoneSchema().optional(),
  })
  .test('outlet-or-hq', 'Use either outlet or hq, not both', (value) => !(value.outlet && value.hq));

export type ListAuditQuery = yup.InferType<typeof listAuditQuerySchema>;
