import { Router } from 'express';
import { ROUTES } from '../../constants/routes.constant';
import asyncHandler from '../../middlewares/asyncHandler.middleware';
import { outletsController as c } from './outlets.controller';

const router = Router();

router.get(ROUTES.OUTLETS.BASE, asyncHandler(c.list.bind(c)));
router.post(ROUTES.OUTLETS.BASE, asyncHandler(c.create.bind(c)));
router.get(ROUTES.OUTLETS.ONE, asyncHandler(c.get.bind(c)));
router.patch(ROUTES.OUTLETS.ONE, asyncHandler(c.update.bind(c)));
router.patch(ROUTES.OUTLETS.STATUS, asyncHandler(c.changeStatus.bind(c)));

router.get(ROUTES.OUTLETS.MANAGERS, asyncHandler(c.listManagers.bind(c)));
router.post(ROUTES.OUTLETS.MANAGERS, asyncHandler(c.appointManager.bind(c)));
router.delete(ROUTES.OUTLETS.MANAGER, asyncHandler(c.removeManager.bind(c)));

export default router;
