import { Router } from 'express';
import { ROUTES } from '../../constants/routes.constant';
import asyncHandler from '../../middlewares/asyncHandler.middleware';
import { outletProductsController as c } from './outletProducts.controller';

const router = Router();

router.get(ROUTES.OUTLET_PRODUCTS.BASE, asyncHandler(c.assignments.bind(c)));
router.put(ROUTES.OUTLET_PRODUCTS.ONE, asyncHandler(c.assign.bind(c)));
router.get(ROUTES.OUTLET_PRODUCTS.CATALOG, asyncHandler(c.catalog.bind(c)));
router.get(
  ROUTES.OUTLET_PRODUCTS.CATALOG_CATEGORIES,
  asyncHandler(c.catalogCategories.bind(c))
);

export default router;
