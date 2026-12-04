import { Request, Response } from 'express';
import { PERMISSION } from '../../constants/permissions.constant';
import { Authenticated } from '../../decorators/auth/authenticated.decorator';
import { OutletScope } from '../../decorators/auth/outletScope.decorator';
import { RequirePermission } from '../../decorators/auth/requirePermission.decorator';
import {
  ValidateParams,
  ValidateQuery,
  ValidateRequest,
} from '../../decorators/validation/validate.decorator';
import { sendSuccess } from '../../utils/response.utils';
import { usersService } from './users.service';
import { Actor, UserContext } from './users.types';
import {
  createUserSchema,
  listUsersQuerySchema,
  setUserRolesSchema,
  updateUserSchema,
  usernameParamSchema,
} from './users.validation';
import { PublishEvent } from '../../decorators/events/publishEvent.decorator';
import { userCreated, userRolesChanged, userUpdated } from './users.events';

const hqContext = (): UserContext => ({ outletId: null, outletSlug: null });
const outletContext = (req: Request): UserContext => ({
  outletId: req.outlet!.id,
  outletSlug: req.outlet!.slug,
});
const actorOf = (req: Request): Actor => ({
  id: req.auth!.user.id,
  permissions: req.auth!.permissions,
});

class UsersController {
  // ---- HQ users ----

  @Authenticated()
  @RequirePermission(PERMISSION.HQ_USERS_MANAGE)
  @ValidateQuery(listUsersQuerySchema)
  async listHq(req: Request, res: Response) {
    const { items, meta } = await usersService.list(
      hqContext(),
      req.query as never
    );
    sendSuccess(res, 200, 'OK', items, meta);
  }

  @Authenticated()
  @RequirePermission(PERMISSION.HQ_USERS_MANAGE)
  @ValidateParams(usernameParamSchema)
  async getHq(req: Request, res: Response) {
    sendSuccess(
      res,
      200,
      'OK',
      await usersService.get(hqContext(), req.params.username)
    );
  }

  @Authenticated()
  @RequirePermission(PERMISSION.HQ_USERS_MANAGE)
  @ValidateRequest(createUserSchema)
  @PublishEvent(userCreated)
  async createHq(req: Request, res: Response) {
    const user = await usersService.create(hqContext(), actorOf(req), req.body);
    sendSuccess(res, 201, 'User created', user);
  }

  @Authenticated()
  @RequirePermission(PERMISSION.HQ_USERS_MANAGE)
  @ValidateParams(usernameParamSchema)
  @ValidateRequest(updateUserSchema)
  @PublishEvent(userUpdated)
  async updateHq(req: Request, res: Response) {
    const user = await usersService.update(
      hqContext(),
      actorOf(req),
      req.params.username,
      req.body
    );
    sendSuccess(res, 200, 'User updated', user);
  }

  @Authenticated()
  @RequirePermission(PERMISSION.HQ_USERS_MANAGE)
  @ValidateParams(usernameParamSchema)
  @ValidateRequest(setUserRolesSchema)
  @PublishEvent(userRolesChanged)
  async setRolesHq(req: Request, res: Response) {
    const user = await usersService.setRoles(
      hqContext(),
      actorOf(req),
      req.params.username,
      req.body.role_slugs
    );
    sendSuccess(res, 200, 'Roles updated', user);
  }

  // ---- Outlet users ----

  @Authenticated()
  @RequirePermission(PERMISSION.OUTLET_USERS_MANAGE)
  @OutletScope()
  @ValidateQuery(listUsersQuerySchema)
  async listOutlet(req: Request, res: Response) {
    const { items, meta } = await usersService.list(
      outletContext(req),
      req.query as never
    );
    sendSuccess(res, 200, 'OK', items, meta);
  }

  @Authenticated()
  @RequirePermission(PERMISSION.OUTLET_USERS_MANAGE)
  @OutletScope()
  @ValidateParams(usernameParamSchema)
  async getOutlet(req: Request, res: Response) {
    sendSuccess(
      res,
      200,
      'OK',
      await usersService.get(outletContext(req), req.params.username)
    );
  }

  @Authenticated()
  @RequirePermission(PERMISSION.OUTLET_USERS_MANAGE)
  @OutletScope()
  @ValidateRequest(createUserSchema)
  @PublishEvent(userCreated)
  async createOutlet(req: Request, res: Response) {
    const user = await usersService.create(
      outletContext(req),
      actorOf(req),
      req.body
    );
    sendSuccess(res, 201, 'User created', user);
  }

  @Authenticated()
  @RequirePermission(PERMISSION.OUTLET_USERS_MANAGE)
  @OutletScope()
  @ValidateParams(usernameParamSchema)
  @ValidateRequest(updateUserSchema)
  @PublishEvent(userUpdated)
  async updateOutlet(req: Request, res: Response) {
    const user = await usersService.update(
      outletContext(req),
      actorOf(req),
      req.params.username,
      req.body
    );
    sendSuccess(res, 200, 'User updated', user);
  }

  @Authenticated()
  @RequirePermission(PERMISSION.OUTLET_USERS_MANAGE)
  @OutletScope()
  @ValidateParams(usernameParamSchema)
  @ValidateRequest(setUserRolesSchema)
  @PublishEvent(userRolesChanged)
  async setRolesOutlet(req: Request, res: Response) {
    const user = await usersService.setRoles(
      outletContext(req),
      actorOf(req),
      req.params.username,
      req.body.role_slugs
    );
    sendSuccess(res, 200, 'Roles updated', user);
  }
}

export const usersController = new UsersController();
