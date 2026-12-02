import { Request, Response } from 'express';
import { Authenticated } from '../../decorators/auth/authenticated.decorator';
import { OutletScope } from '../../decorators/auth/outletScope.decorator';
import { RequirePermission } from '../../decorators/auth/requirePermission.decorator';
import {
  ValidateParams,
  ValidateQuery,
} from '../../decorators/validation/validate.decorator';
import { PERMISSION } from '../../constants/permissions.constant';
import { sendSuccess } from '../../utils/response.utils';
import { outletsService, toOutletView } from './outlets.service';
import {
  listOutletsQuerySchema,
  outletSlugParamSchema,
} from './outlets.validation';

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
}

export const outletsController = new OutletsController();
