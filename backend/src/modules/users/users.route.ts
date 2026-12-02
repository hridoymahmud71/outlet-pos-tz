import { Router } from 'express';
import { ROUTES } from '../../constants/routes.constant';
import asyncHandler from '../../middlewares/asyncHandler.middleware';
import { usersController as c } from './users.controller';

const router = Router();

router.get(ROUTES.USERS.HQ, asyncHandler(c.listHq.bind(c)));
router.post(ROUTES.USERS.HQ, asyncHandler(c.createHq.bind(c)));
router.get(ROUTES.USERS.HQ_ONE, asyncHandler(c.getHq.bind(c)));
router.patch(ROUTES.USERS.HQ_ONE, asyncHandler(c.updateHq.bind(c)));
router.put(ROUTES.USERS.HQ_ROLES, asyncHandler(c.setRolesHq.bind(c)));

router.get(ROUTES.USERS.OUTLET, asyncHandler(c.listOutlet.bind(c)));
router.post(ROUTES.USERS.OUTLET, asyncHandler(c.createOutlet.bind(c)));
router.get(ROUTES.USERS.OUTLET_ONE, asyncHandler(c.getOutlet.bind(c)));
router.patch(ROUTES.USERS.OUTLET_ONE, asyncHandler(c.updateOutlet.bind(c)));
router.put(ROUTES.USERS.OUTLET_ROLES, asyncHandler(c.setRolesOutlet.bind(c)));

export default router;
