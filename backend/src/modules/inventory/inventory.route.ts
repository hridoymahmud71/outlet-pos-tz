import { Router } from 'express';
import { ROUTES } from '../../constants/routes.constant';
import asyncHandler from '../../middlewares/asyncHandler.middleware';
import { inventoryController as c } from './inventory.controller';

const router = Router();

router.get(ROUTES.INVENTORY.BASE, asyncHandler(c.list.bind(c)));
router.patch(ROUTES.INVENTORY.ONE, asyncHandler(c.adjust.bind(c)));

export default router;
