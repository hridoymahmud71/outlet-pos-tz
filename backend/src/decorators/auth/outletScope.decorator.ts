import { Request } from 'express';
import createError from 'http-errors';
import { outletsService } from '../../modules/outlets/outlets.service';

/**
 * For routes under /outlets/:outletSlug. Loads the outlet into req.outlet (404 if unknown).
 * Outlet users may only reach their own outlet (403); HQ users (no outlet) may reach any,
 * and their permissions still decide what they can do there. Place below Authenticated.
 */
export const OutletScope =
  () => (_proto: object, _key: string, descriptor: PropertyDescriptor) => {
    const original = descriptor.value;
    descriptor.value = async function (
      this: unknown,
      req: Request,
      ...rest: unknown[]
    ) {
      if (!req.auth) throw createError(401, 'Authorization token required');
      const outlet = await outletsService.getBySlugOrFail(
        req.params.outletSlug
      );
      const ownOutletId = req.auth.user.outlet_id;
      if (ownOutletId !== null && ownOutletId !== outlet.id) {
        throw createError(403, 'You do not have access to this outlet');
      }
      req.outlet = outlet;
      return original.call(this, req, ...rest);
    };
    return descriptor;
  };
