import { Request } from 'express';
import createError from 'http-errors';
import {
  OUTLET_PERMISSIONS,
  PERMISSION,
  PermissionCode,
} from '../../constants/permissions.constant';

const isOutletPermission = (code: PermissionCode) => OUTLET_PERMISSIONS.includes(code);

/**
 * The caller must hold at least one of the listed permissions. Place below Authenticated.
 *
 * Working inside an outlet from head office needs one more thing. An HQ user (no outlet of their
 * own) whose only grounds for an /outlets/:outletSlug/... route are outlet permissions (sell, void,
 * stock, staff...) must also hold `outlets.access`. Routes that an HQ permission already opens
 * (outlets.manage, catalog.assign, reports.view_all) do not need it, and outlet staff never do.
 */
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
      const held = allowed.filter((code) => req.auth!.permissions.has(code));
      if (held.length === 0) {
        throw createError(403, 'Insufficient permissions');
      }
      const fromHeadOffice = req.auth.user.outlet_id === null;
      if (
        req.params.outletSlug &&
        fromHeadOffice &&
        held.every(isOutletPermission) &&
        !req.auth.permissions.has(PERMISSION.OUTLETS_ACCESS)
      ) {
        throw createError(403, 'You need permission to enter outlets');
      }
      return original.call(this, req, ...rest);
    };
    return descriptor;
  };
