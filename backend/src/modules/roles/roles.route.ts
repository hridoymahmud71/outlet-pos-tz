import { Router } from 'express';
import { ROUTES } from '../../constants/routes.constant';
import asyncHandler from '../../middlewares/asyncHandler.middleware';
import { rolesController as c } from './roles.controller';

const router = Router();

router.get(ROUTES.PERMISSIONS, asyncHandler(c.permissions.bind(c)));

router.get(ROUTES.ROLES.HQ, asyncHandler(c.listHq.bind(c)));
router.post(ROUTES.ROLES.HQ, asyncHandler(c.createHq.bind(c)));
router.patch(ROUTES.ROLES.HQ_ONE, asyncHandler(c.updateHq.bind(c)));
router.delete(ROUTES.ROLES.HQ_ONE, asyncHandler(c.removeHq.bind(c)));

router.get(ROUTES.ROLES.OUTLET, asyncHandler(c.listOutlet.bind(c)));
router.post(ROUTES.ROLES.OUTLET, asyncHandler(c.createOutlet.bind(c)));
router.patch(ROUTES.ROLES.OUTLET_ONE, asyncHandler(c.updateOutlet.bind(c)));
router.delete(ROUTES.ROLES.OUTLET_ONE, asyncHandler(c.removeOutlet.bind(c)));

export default router;
