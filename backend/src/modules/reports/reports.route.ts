import { Router } from 'express';
import { ROUTES } from '../../constants/routes.constant';
import asyncHandler from '../../middlewares/asyncHandler.middleware';
import { reportsController as c } from './reports.controller';

const router = Router();

router.get(ROUTES.REPORTS.REVENUE_BY_OUTLET, asyncHandler(c.revenueByOutlet.bind(c)));
router.get(ROUTES.REPORTS.TOP_PRODUCTS, asyncHandler(c.topProducts.bind(c)));
router.get(ROUTES.REPORTS.OUTLET_SUMMARY, asyncHandler(c.outletSummary.bind(c)));

export default router;
