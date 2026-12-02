import * as yup from 'yup';
import { OUTLET_STATUS } from '../../constants/status.constant';
import { paginationQuerySchema } from '../../utils/pagination.utils';
import { SLUG_PATTERN } from '../../utils/slug.utils';
import { createUserSchema, USERNAME_PATTERN } from '../users/users.validation';

export const outletSlugParamSchema = yup.object({
  outletSlug: yup.string().matches(SLUG_PATTERN).max(80).required(),
});

export const managerParamSchema = yup.object({
  outletSlug: yup.string().matches(SLUG_PATTERN).max(80).required(),
  username: yup
    .string()
    .trim()
    .lowercase()
    .matches(USERNAME_PATTERN)
    .required(),
});

export const listOutletsQuerySchema = paginationQuerySchema.shape({
  /** One status, or "all". Default hides CLOSED outlets. */
  status: yup
    .string()
    .oneOf([...Object.values(OUTLET_STATUS), 'all'])
    .optional(),
});

export const createOutletSchema = yup.object({
  name: yup.string().trim().min(2).max(120).required(),
  /** Receipt prefix, for example GUL gives GUL-000042. */
  code: yup
    .string()
    .trim()
    .uppercase()
    .matches(/^[A-Z0-9]{2,10}$/, 'code must be 2-10 letters or digits')
    .required(),
  status: yup
    .string()
    .oneOf([OUTLET_STATUS.UPCOMING, OUTLET_STATUS.ACTIVE])
    .default(OUTLET_STATUS.UPCOMING),
});

export const updateOutletSchema = yup.object({
  name: yup.string().trim().min(2).max(120).required(),
});

export const changeStatusSchema = yup.object({
  status: yup.string().oneOf(Object.values(OUTLET_STATUS)).required(),
});

/** Appoint a manager: pick an existing outlet user, or create a new one. Exactly one of the two. */
export const appointManagerSchema = yup
  .object({
    existing_username: yup
      .string()
      .trim()
      .lowercase()
      .matches(USERNAME_PATTERN)
      .optional(),
    new_user: createUserSchema
      .omit(['role_slugs'])
      .optional()
      .default(undefined),
  })
  .test(
    'exactly-one',
    'Provide either existing_username or new_user',
    (value) => Boolean(value.existing_username) !== Boolean(value.new_user)
  );

export type ListOutletsQuery = yup.InferType<typeof listOutletsQuerySchema>;
export type CreateOutletInput = yup.InferType<typeof createOutletSchema>;
export type AppointManagerInput = yup.InferType<typeof appointManagerSchema>;
