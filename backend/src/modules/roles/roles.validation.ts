import * as yup from 'yup';
import { SCOPE } from '../../constants/status.constant';
import { SLUG_PATTERN } from '../../utils/slug.utils';

const permissionList = yup
  .array()
  .of(yup.string().trim().max(60).required())
  .min(1, 'Choose at least one permission')
  .max(40);

export const createRoleSchema = yup.object({
  name: yup.string().trim().min(2).max(80).required(),
  permissions: permissionList.required(),
});

export const updateRoleSchema = yup
  .object({
    name: yup.string().trim().min(2).max(80).optional(),
    permissions: permissionList.optional(),
  })
  .test(
    'at-least-one',
    'Provide a name or permissions to change',
    (value) => value.name !== undefined || value.permissions !== undefined
  );

export const roleSlugParamSchema = yup.object({
  outletSlug: yup.string().matches(SLUG_PATTERN).max(80).optional(),
  roleSlug: yup.string().matches(SLUG_PATTERN).max(80).required(),
});

export const permissionsQuerySchema = yup.object({
  scope: yup.string().oneOf(Object.values(SCOPE)).optional(),
});

export type CreateRoleInput = yup.InferType<typeof createRoleSchema>;
export type UpdateRoleInput = yup.InferType<typeof updateRoleSchema>;
