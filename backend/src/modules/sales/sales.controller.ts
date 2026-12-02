import { Request, Response } from 'express';
import { PERMISSION } from '../../constants/permissions.constant';
import { Authenticated } from '../../decorators/auth/authenticated.decorator';
import { OutletScope } from '../../decorators/auth/outletScope.decorator';
import { RequirePermission } from '../../decorators/auth/requirePermission.decorator';
import {
  RequireIdempotencyKey,
  ValidateParams,
  ValidateQuery,
  ValidateRequest,
} from '../../decorators/validation/validate.decorator';
import { sendSuccess } from '../../utils/response.utils';
import { salesService } from './sales.service';
import {
  createSaleSchema,
  listSalesQuerySchema,
  outletSlugParamSchema,
  receiptParamsSchema,
  voidSaleSchema,
} from './sales.validation';

class SalesController {
  @Authenticated()
  @RequirePermission(PERMISSION.POS_SELL)
  @OutletScope()
  @RequireIdempotencyKey()
  @ValidateParams(outletSlugParamSchema)
  @ValidateRequest(createSaleSchema)
  async create(req: Request, res: Response) {
    const { sale, replayed } = await salesService.create(
      req.outlet!,
      { id: req.auth!.user.id },
      req.idempotencyKey!,
      req.body
    );
    sendSuccess(
      res,
      replayed ? 200 : 201,
      replayed ? 'Sale already recorded' : 'Sale completed',
      sale
    );
  }

  @Authenticated()
  @RequirePermission(PERMISSION.SALES_VIEW)
  @OutletScope()
  @ValidateParams(outletSlugParamSchema)
  @ValidateQuery(listSalesQuerySchema)
  async list(req: Request, res: Response) {
    const { items, meta } = await salesService.list(req.outlet!, req.query as never);
    sendSuccess(res, 200, 'OK', items, meta);
  }

  @Authenticated()
  @RequirePermission(PERMISSION.SALES_VIEW)
  @OutletScope()
  @ValidateParams(receiptParamsSchema)
  async get(req: Request, res: Response) {
    const sale = await salesService.getByReceiptNo(
      req.outlet!,
      Number(req.params.receiptNo)
    );
    sendSuccess(res, 200, 'OK', sale);
  }

  @Authenticated()
  @RequirePermission(PERMISSION.SALES_VOID)
  @OutletScope()
  @ValidateParams(receiptParamsSchema)
  @ValidateRequest(voidSaleSchema)
  async void(req: Request, res: Response) {
    const sale = await salesService.void(
      req.outlet!,
      { id: req.auth!.user.id },
      Number(req.params.receiptNo),
      req.body
    );
    sendSuccess(res, 200, 'Sale voided', sale);
  }
}

export const salesController = new SalesController();
