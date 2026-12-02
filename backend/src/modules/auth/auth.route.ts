import { Router } from 'express';
import { ROUTES } from '../../constants/routes.constant';
import asyncHandler from '../../middlewares/asyncHandler.middleware';
import { loginRateLimiter } from '../../middlewares/rateLimiter.middleware';
import { authController } from './auth.controller';

const router = Router();

router.post(
  ROUTES.AUTH.LOGIN,
  loginRateLimiter,
  asyncHandler(authController.login.bind(authController))
);
router.post(
  ROUTES.AUTH.LOGOUT,
  asyncHandler(authController.logout.bind(authController))
);
router.get(
  ROUTES.AUTH.ME,
  asyncHandler(authController.me.bind(authController))
);

export default router;
