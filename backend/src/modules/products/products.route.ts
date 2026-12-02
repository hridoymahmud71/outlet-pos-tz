import { Router } from 'express';
import { ROUTES } from '../../constants/routes.constant';
import asyncHandler from '../../middlewares/asyncHandler.middleware';
import { productsController as c } from './products.controller';

const router = Router();

router.get(ROUTES.PRODUCTS.BASE, asyncHandler(c.list.bind(c)));
router.post(ROUTES.PRODUCTS.BASE, asyncHandler(c.create.bind(c)));
// Registered before ONE, or "categories" would be read as a product slug.
router.get(ROUTES.PRODUCTS.CATEGORIES, asyncHandler(c.categories.bind(c)));
router.get(ROUTES.PRODUCTS.ONE, asyncHandler(c.get.bind(c)));
router.patch(ROUTES.PRODUCTS.ONE, asyncHandler(c.update.bind(c)));
router.patch(ROUTES.PRODUCTS.STATUS, asyncHandler(c.changeStatus.bind(c)));

export default router;
