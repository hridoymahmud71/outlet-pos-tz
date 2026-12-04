import { Request, Response } from 'express';
import { PERMISSION } from '../../constants/permissions.constant';
import { Authenticated } from '../../decorators/auth/authenticated.decorator';
import { OutletScope } from '../../decorators/auth/outletScope.decorator';
import { RequirePermission } from '../../decorators/auth/requirePermission.decorator';
import {
  ValidateParams,
  ValidateQuery,
} from '../../decorators/validation/validate.decorator';
import { sendSuccess } from '../../utils/response.utils';
import { reportsService } from './reports.service';
import {
  outletSlugParamSchema,
  outletSummaryQuerySchema,
  revenueQuerySchema,
  topProductsQuerySchema,
} from './reports.validation';

class ReportsController {
  @Authenticated()
  @RequirePermission(PERMISSION.REPORTS_VIEW_ALL)
  @ValidateQuery(revenueQuerySchema)
  async revenueByOutlet(req: Request, res: Response) {
    const { data, meta } = await reportsService.revenueByOutlet(req.query as never);
    sendSuccess(res, 200, 'OK', data, meta);
  }

  @Authenticated()
  @RequirePermission(PERMISSION.REPORTS_VIEW_ALL)
  @ValidateQuery(topProductsQuerySchema)
  async topProducts(req: Request, res: Response) {
    const { data, meta } = await reportsService.topProducts(req.query as never);
    sendSuccess(res, 200, 'OK', data, meta);
  }

  @Authenticated()
  @RequirePermission(PERMISSION.OUTLET_REPORTS_VIEW, PERMISSION.REPORTS_VIEW_ALL)
  @OutletScope()
  @ValidateParams(outletSlugParamSchema)
  @ValidateQuery(outletSummaryQuerySchema)
  async outletSummary(req: Request, res: Response) {
    const { data, meta } = await reportsService.outletSummary(
      req.outlet!,
      req.query as never
    );
    sendSuccess(res, 200, 'OK', data, meta);
  }
}

export const reportsController = new ReportsController();
