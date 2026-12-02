import { Router } from 'express';
import { ROUTES } from '../../constants/routes.constant';
import asyncHandler from '../../middlewares/asyncHandler.middleware';
import { healthController } from './health.controller';

const router = Router();

router.get(
  ROUTES.HEALTH.V1,
  asyncHandler(healthController.getHealth.bind(healthController))
);

export default router;
