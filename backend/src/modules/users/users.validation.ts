import * as yup from 'yup';
import { paginationQuerySchema } from '../../utils/pagination.utils';
import { PASSWORD_RULES } from '../../utils/password.utils';
import { SLUG_PATTERN } from '../../utils/slug.utils';

export const USERNAME_PATTERN = /^[a-z0-9][a-z0-9._-]{2,59}$/;

const password = yup
  .string()
  .min(PASSWORD_RULES.MIN_LENGTH)
  .max(PASSWORD_RULES.MAX_LENGTH);

const roleSlugs = yup
  .array()
  .of(yup.string().matches(SLUG_PATTERN).max(80).required())
  .max(20);

export const createUserSchema = yup.object({
  name: yup.string().trim().min(2).max(120).required(),
  email: yup.string().trim().lowercase().email().max(254).required(),
  username: yup
    .string()
    .trim()
    .lowercase()
    .matches(
      USERNAME_PATTERN,
      'username must be 3-60 characters: a-z, 0-9, dot, dash, underscore'
    )
    .required(),
  password: password.required(),
  role_slugs: roleSlugs.default([]),
});

export const updateUserSchema = yup
  .object({
    name: yup.string().trim().min(2).max(120).optional(),
    email: yup.string().trim().lowercase().email().max(254).optional(),
    password: password.optional(),
    is_active: yup.boolean().optional(),
  })
  .test('at-least-one', 'Provide at least one field to change', (value) =>
    Object.values(value).some((field) => field !== undefined)
  );

export const setUserRolesSchema = yup.object({
  role_slugs: roleSlugs.required(),
});

export const usernameParamSchema = yup.object({
  outletSlug: yup.string().matches(SLUG_PATTERN).max(80).optional(),
  username: yup
    .string()
    .trim()
    .lowercase()
    .matches(USERNAME_PATTERN)
    .required(),
});

export const listUsersQuerySchema = paginationQuerySchema.shape({
  is_active: yup.string().oneOf(['yes', 'no']).optional(),
});

export type CreateUserInput = yup.InferType<typeof createUserSchema>;
export type UpdateUserInput = yup.InferType<typeof updateUserSchema>;
export type ListUsersQuery = yup.InferType<typeof listUsersQuerySchema>;
