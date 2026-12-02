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
import { inventoryService } from './inventory.service';
import {
  adjustStockSchema,
  listInventoryQuerySchema,
  outletSlugParamSchema,
  stockParamsSchema,
} from './inventory.validation';
import { PublishEvent } from '../../decorators/events/publishEvent.decorator';
import { stockAdjusted } from './inventory.events';

class InventoryController {
  @Authenticated()
  @RequirePermission(PERMISSION.INVENTORY_VIEW)
  @OutletScope()
  @ValidateParams(outletSlugParamSchema)
  @ValidateQuery(listInventoryQuerySchema)
  async list(req: Request, res: Response) {
    const { items, meta } = await inventoryService.list(req.outlet!, req.query as never);
    sendSuccess(res, 200, 'OK', items, meta);
  }

  @Authenticated()
  @RequirePermission(PERMISSION.INVENTORY_MANAGE)
  @OutletScope()
  @ValidateParams(stockParamsSchema)
  @ValidateRequest(adjustStockSchema)
  @PublishEvent(stockAdjusted)
  async adjust(req: Request, res: Response) {
    const stock = await inventoryService.adjust(
      req.outlet!,
      req.params.productSlug,
      req.body
    );
    sendSuccess(res, 200, 'Stock updated', stock);
  }
}

export const inventoryController = new InventoryController();
