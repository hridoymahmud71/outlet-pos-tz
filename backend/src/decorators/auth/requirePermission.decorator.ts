import { Request } from 'express';
import createError from 'http-errors';
import { PermissionCode } from '../../constants/permissions.constant';

/** The caller must hold at least one of the listed permissions. Place below Authenticated. */
export const RequirePermission =
  (...allowed: PermissionCode[]) =>
  (_proto: object, _key: string, descriptor: PropertyDescriptor) => {
    const original = descriptor.value;
    descriptor.value = async function (
      this: unknown,
      req: Request,
      ...rest: unknown[]
    ) {
      if (!req.auth) throw createError(401, 'Authorization token required');
      if (!allowed.some((code) => req.auth!.permissions.has(code))) {
        throw createError(403, 'Insufficient permissions');
      }
      return original.call(this, req, ...rest);
    };
    return descriptor;
  };
