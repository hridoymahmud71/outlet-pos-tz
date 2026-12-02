import { Request } from 'express';
import { authService } from '../../modules/auth/auth.service';

/** Requires a valid Bearer token; sets req.auth = { user, permissions, token_id }. */
export const Authenticated =
  () => (_proto: object, _key: string, descriptor: PropertyDescriptor) => {
    const original = descriptor.value;
    descriptor.value = async function (
      this: unknown,
      req: Request,
      ...rest: unknown[]
    ) {
      req.auth = await authService.authenticate(req.headers.authorization);
      return original.call(this, req, ...rest);
    };
    return descriptor;
  };
