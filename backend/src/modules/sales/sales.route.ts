import { Router } from 'express';
import { ROUTES } from '../../constants/routes.constant';
import asyncHandler from '../../middlewares/asyncHandler.middleware';
import { salesRateLimiter } from '../../middlewares/rateLimiter.middleware';
import { salesController as c } from './sales.controller';

const router = Router();

router.post(ROUTES.SALES.BASE, salesRateLimiter, asyncHandler(c.create.bind(c)));
router.get(ROUTES.SALES.BASE, asyncHandler(c.list.bind(c)));
router.get(ROUTES.SALES.ONE, asyncHandler(c.get.bind(c)));
router.post(ROUTES.SALES.VOID, asyncHandler(c.void.bind(c)));

export default router;
