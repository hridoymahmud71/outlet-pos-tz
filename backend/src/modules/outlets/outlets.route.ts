import { Router } from 'express';
import { ROUTES } from '../../constants/routes.constant';
import asyncHandler from '../../middlewares/asyncHandler.middleware';
import { outletsController } from './outlets.controller';

const router = Router();

router.get(
  ROUTES.OUTLETS.BASE,
  asyncHandler(outletsController.list.bind(outletsController))
);
router.get(
  ROUTES.OUTLETS.ONE,
  asyncHandler(outletsController.get.bind(outletsController))
);

export default router;
