import { Request, Response } from 'express';
import { PERMISSION } from '../../constants/permissions.constant';
import { SCOPE } from '../../constants/status.constant';
import { Authenticated } from '../../decorators/auth/authenticated.decorator';
import { OutletScope } from '../../decorators/auth/outletScope.decorator';
import { RequirePermission } from '../../decorators/auth/requirePermission.decorator';
import {
  ValidateParams,
  ValidateQuery,
  ValidateRequest,
} from '../../decorators/validation/validate.decorator';
import { sendSuccess } from '../../utils/response.utils';
import { rolesService } from './roles.service';
import { RoleContext } from './roles.types';
import {
  createRoleSchema,
  permissionsQuerySchema,
  roleSlugParamSchema,
  updateRoleSchema,
} from './roles.validation';
import { PublishEvent } from '../../decorators/events/publishEvent.decorator';
import { roleCreated, roleDeleted, roleUpdated } from './roles.events';

const hqContext = (): RoleContext => ({ scope: SCOPE.HQ, outletId: null });
const outletContext = (req: Request): RoleContext => ({
  scope: SCOPE.OUTLET,
  outletId: req.outlet!.id,
});

class RolesController {
  @Authenticated()
  @RequirePermission(PERMISSION.HQ_ROLES_MANAGE, PERMISSION.OUTLET_ROLES_MANAGE)
  @ValidateQuery(permissionsQuerySchema)
  async permissions(req: Request, res: Response) {
    const scope = (req.query as { scope?: 'HQ' | 'OUTLET' }).scope;
    sendSuccess(res, 200, 'OK', await rolesService.listPermissions(scope));
  }

  // ---- HQ roles ----

  @Authenticated()
  @RequirePermission(PERMISSION.HQ_ROLES_MANAGE)
  async listHq(_req: Request, res: Response) {
    sendSuccess(res, 200, 'OK', await rolesService.list(hqContext()));
  }

  @Authenticated()
  @RequirePermission(PERMISSION.HQ_ROLES_MANAGE)
  @ValidateRequest(createRoleSchema)
  @PublishEvent(roleCreated)
  async createHq(req: Request, res: Response) {
    const role = await rolesService.create(
      hqContext(),
      req.auth!.permissions,
      req.body
    );
    sendSuccess(res, 201, 'Role created', role);
  }

  @Authenticated()
  @RequirePermission(PERMISSION.HQ_ROLES_MANAGE)
  @ValidateParams(roleSlugParamSchema)
  @ValidateRequest(updateRoleSchema)
  @PublishEvent(roleUpdated)
  async updateHq(req: Request, res: Response) {
    const role = await rolesService.update(
      hqContext(),
      req.auth!.permissions,
      req.params.roleSlug,
      req.body
    );
    sendSuccess(res, 200, 'Role updated', role);
  }

  @Authenticated()
  @RequirePermission(PERMISSION.HQ_ROLES_MANAGE)
  @ValidateParams(roleSlugParamSchema)
  @PublishEvent(roleDeleted)
  async removeHq(req: Request, res: Response) {
    await rolesService.remove(
      hqContext(),
      req.auth!.permissions,
      req.params.roleSlug
    );
    sendSuccess(res, 200, 'Role deleted');
  }

  // ---- Outlet roles ----

  @Authenticated()
  @RequirePermission(PERMISSION.OUTLET_ROLES_MANAGE)
  @OutletScope()
  async listOutlet(req: Request, res: Response) {
    sendSuccess(res, 200, 'OK', await rolesService.list(outletContext(req)));
  }

  @Authenticated()
  @RequirePermission(PERMISSION.OUTLET_ROLES_MANAGE)
  @OutletScope()
  @ValidateRequest(createRoleSchema)
  @PublishEvent(roleCreated)
  async createOutlet(req: Request, res: Response) {
    const role = await rolesService.create(
      outletContext(req),
      req.auth!.permissions,
      req.body
    );
    sendSuccess(res, 201, 'Role created', role);
  }

  @Authenticated()
  @RequirePermission(PERMISSION.OUTLET_ROLES_MANAGE)
  @OutletScope()
  @ValidateParams(roleSlugParamSchema)
  @ValidateRequest(updateRoleSchema)
  @PublishEvent(roleUpdated)
  async updateOutlet(req: Request, res: Response) {
    const role = await rolesService.update(
      outletContext(req),
      req.auth!.permissions,
      req.params.roleSlug,
      req.body
    );
    sendSuccess(res, 200, 'Role updated', role);
  }

  @Authenticated()
  @RequirePermission(PERMISSION.OUTLET_ROLES_MANAGE)
  @OutletScope()
  @ValidateParams(roleSlugParamSchema)
  @PublishEvent(roleDeleted)
  async removeOutlet(req: Request, res: Response) {
    await rolesService.remove(
      outletContext(req),
      req.auth!.permissions,
      req.params.roleSlug
    );
    sendSuccess(res, 200, 'Role deleted');
  }
}

export const rolesController = new RolesController();
