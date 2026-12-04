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
import { outletsService, toOutletView } from './outlets.service';
import {
  appointManagerSchema,
  changeStatusSchema,
  createOutletSchema,
  listOutletsQuerySchema,
  managerParamSchema,
  outletSlugParamSchema,
  updateOutletSchema,
} from './outlets.validation';
import { PublishEvent } from '../../decorators/events/publishEvent.decorator';
import {
  managerAppointed,
  managerRemoved,
  outletCreated,
  outletStatusChanged,
  outletUpdated,
} from './outlets.events';

class OutletsController {
  @Authenticated()
  @RequirePermission(PERMISSION.OUTLETS_MANAGE)
  @ValidateQuery(listOutletsQuerySchema)
  async list(req: Request, res: Response) {
    const { items, meta } = await outletsService.list(req.query as never);
    sendSuccess(res, 200, 'OK', items, meta);
  }

  /** Any member of the outlet (or HQ) can read it. */
  @Authenticated()
  @OutletScope()
  @ValidateParams(outletSlugParamSchema)
  async get(req: Request, res: Response) {
    sendSuccess(res, 200, 'OK', toOutletView(req.outlet!));
  }

  @Authenticated()
  @RequirePermission(PERMISSION.OUTLETS_MANAGE)
  @ValidateRequest(createOutletSchema)
  @PublishEvent(outletCreated)
  async create(req: Request, res: Response) {
    sendSuccess(
      res,
      201,
      'Outlet created',
      await outletsService.create(req.body)
    );
  }

  @Authenticated()
  @RequirePermission(PERMISSION.OUTLETS_MANAGE)
  @OutletScope()
  @ValidateParams(outletSlugParamSchema)
  @ValidateRequest(updateOutletSchema)
  @PublishEvent(outletUpdated)
  async update(req: Request, res: Response) {
    const outlet = await outletsService.rename(req.outlet!, req.body.name);
    sendSuccess(res, 200, 'Outlet updated', outlet);
  }

  @Authenticated()
  @RequirePermission(PERMISSION.OUTLETS_MANAGE)
  @OutletScope()
  @ValidateParams(outletSlugParamSchema)
  @ValidateRequest(changeStatusSchema)
  @PublishEvent(outletStatusChanged)
  async changeStatus(req: Request, res: Response) {
    const outlet = await outletsService.changeStatus(
      req.outlet!,
      req.body.status
    );
    sendSuccess(res, 200, 'Outlet status updated', outlet);
  }

  @Authenticated()
  @RequirePermission(PERMISSION.OUTLETS_MANAGE)
  @OutletScope()
  @ValidateParams(outletSlugParamSchema)
  async listManagers(req: Request, res: Response) {
    sendSuccess(res, 200, 'OK', await outletsService.listManagers(req.outlet!));
  }

  @Authenticated()
  @RequirePermission(PERMISSION.OUTLETS_MANAGE)
  @OutletScope()
  @ValidateParams(outletSlugParamSchema)
  @ValidateRequest(appointManagerSchema)
  @PublishEvent(managerAppointed)
  async appointManager(req: Request, res: Response) {
    const manager = await outletsService.appointManager(
      req.outlet!,
      { id: req.auth!.user.id, permissions: req.auth!.permissions },
      req.body
    );
    sendSuccess(res, 201, 'Manager appointed', manager);
  }

  @Authenticated()
  @RequirePermission(PERMISSION.OUTLETS_MANAGE)
  @OutletScope()
  @ValidateParams(managerParamSchema)
  @PublishEvent(managerRemoved)
  async removeManager(req: Request, res: Response) {
    await outletsService.removeManager(req.outlet!, req.params.username);
    sendSuccess(res, 200, 'Manager removed');
  }
}

export const outletsController = new OutletsController();
