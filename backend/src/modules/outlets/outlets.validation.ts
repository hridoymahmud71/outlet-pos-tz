import * as yup from 'yup';
import { OUTLET_STATUS } from '../../constants/status.constant';
import { paginationQuerySchema } from '../../utils/pagination.utils';
import { SLUG_PATTERN } from '../../utils/slug.utils';

export const outletSlugParamSchema = yup.object({
  outletSlug: yup.string().matches(SLUG_PATTERN).max(80).required(),
});

export const listOutletsQuerySchema = paginationQuerySchema.shape({
  /** One status, or "all". Default hides CLOSED outlets. */
  status: yup
    .string()
    .oneOf([...Object.values(OUTLET_STATUS), 'all'])
    .optional(),
});

export type ListOutletsQuery = yup.InferType<typeof listOutletsQuerySchema>;
