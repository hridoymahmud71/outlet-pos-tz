import { Router } from 'express';
import { ROUTES } from '../../constants/routes.constant';
import asyncHandler from '../../middlewares/asyncHandler.middleware';
import { auditController as c } from './audit.controller';

const router = Router();

router.get(ROUTES.AUDIT.BASE, asyncHandler(c.listAll.bind(c)));
router.get(ROUTES.AUDIT.OUTLET, asyncHandler(c.listForOutlet.bind(c)));

export default router;
