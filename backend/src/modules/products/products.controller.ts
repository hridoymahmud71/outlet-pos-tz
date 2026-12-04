import { Request, Response } from 'express';
import { PERMISSION } from '../../constants/permissions.constant';
import { Authenticated } from '../../decorators/auth/authenticated.decorator';
import { RequirePermission } from '../../decorators/auth/requirePermission.decorator';
import {
  ValidateParams,
  ValidateQuery,
  ValidateRequest,
} from '../../decorators/validation/validate.decorator';
import { sendSuccess } from '../../utils/response.utils';
import { productsService } from './products.service';
import {
  changeProductStatusSchema,
  createProductSchema,
  listProductsQuerySchema,
  productSlugParamSchema,
  updateProductSchema,
} from './products.validation';
import { PublishEvent } from '../../decorators/events/publishEvent.decorator';
import { productCreated, productStatusChanged, productUpdated } from './products.events';

class ProductsController {
  @Authenticated()
  @RequirePermission(PERMISSION.CATALOG_MANAGE)
  @ValidateQuery(listProductsQuerySchema)
  async list(req: Request, res: Response) {
    const { items, meta } = await productsService.list(req.query as never);
    sendSuccess(res, 200, 'OK', items, meta);
  }

  @Authenticated()
  @RequirePermission(PERMISSION.CATALOG_MANAGE)
  async categories(_req: Request, res: Response) {
    sendSuccess(res, 200, 'OK', await productsService.categories());
  }

  @Authenticated()
  @RequirePermission(PERMISSION.CATALOG_MANAGE)
  @ValidateParams(productSlugParamSchema)
  async get(req: Request, res: Response) {
    sendSuccess(res, 200, 'OK', await productsService.get(req.params.productSlug));
  }

  @Authenticated()
  @RequirePermission(PERMISSION.CATALOG_MANAGE)
  @ValidateRequest(createProductSchema)
  @PublishEvent(productCreated)
  async create(req: Request, res: Response) {
    sendSuccess(res, 201, 'Product created', await productsService.create(req.body));
  }

  @Authenticated()
  @RequirePermission(PERMISSION.CATALOG_MANAGE)
  @ValidateParams(productSlugParamSchema)
  @ValidateRequest(updateProductSchema)
  @PublishEvent(productUpdated)
  async update(req: Request, res: Response) {
    const product = await productsService.update(req.params.productSlug, req.body);
    sendSuccess(res, 200, 'Product updated', product);
  }

  @Authenticated()
  @RequirePermission(PERMISSION.CATALOG_MANAGE)
  @ValidateParams(productSlugParamSchema)
  @ValidateRequest(changeProductStatusSchema)
  @PublishEvent(productStatusChanged)
  async changeStatus(req: Request, res: Response) {
    const product = await productsService.changeStatus(
      req.params.productSlug,
      req.body.status
    );
    sendSuccess(res, 200, 'Product status updated', product);
  }
}

export const productsController = new ProductsController();
