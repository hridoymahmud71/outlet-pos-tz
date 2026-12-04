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
import { outletProductsService } from './outletProducts.service';
import {
  assignmentParamsSchema,
  assignProductSchema,
  listAssignmentsQuerySchema,
  listCatalogQuerySchema,
  outletSlugOnlyParamSchema,
} from './outletProducts.validation';
import { PublishEvent } from '../../decorators/events/publishEvent.decorator';
import { productAssigned } from './outletProducts.events';

class OutletProductsController {
  @Authenticated()
  @RequirePermission(PERMISSION.CATALOG_ASSIGN)
  @OutletScope()
  @ValidateParams(assignmentParamsSchema)
  @ValidateRequest(assignProductSchema)
  @PublishEvent(productAssigned)
  async assign(req: Request, res: Response) {
    const { created, view } = await outletProductsService.assign(
      req.outlet!,
      req.params.productSlug,
      req.body
    );
    sendSuccess(
      res,
      created ? 201 : 200,
      created ? 'Product assigned' : 'Assignment updated',
      view
    );
  }

  @Authenticated()
  @RequirePermission(PERMISSION.CATALOG_ASSIGN)
  @OutletScope()
  @ValidateParams(outletSlugOnlyParamSchema)
  @ValidateQuery(listAssignmentsQuerySchema)
  async assignments(req: Request, res: Response) {
    const { items, meta } = await outletProductsService.assignments(
      req.outlet!,
      req.query as never
    );
    sendSuccess(res, 200, 'OK', items, meta);
  }

  @Authenticated()
  @RequirePermission(PERMISSION.CATALOG_VIEW)
  @OutletScope()
  @ValidateParams(outletSlugOnlyParamSchema)
  @ValidateQuery(listCatalogQuerySchema)
  async catalog(req: Request, res: Response) {
    const { items, meta } = await outletProductsService.catalog(
      req.outlet!,
      req.query as never
    );
    sendSuccess(res, 200, 'OK', items, meta);
  }

  @Authenticated()
  @RequirePermission(PERMISSION.CATALOG_VIEW)
  @OutletScope()
  @ValidateParams(outletSlugOnlyParamSchema)
  async catalogCategories(req: Request, res: Response) {
    sendSuccess(res, 200, 'OK', await outletProductsService.catalogCategories(req.outlet!));
  }
}

export const outletProductsController = new OutletProductsController();
