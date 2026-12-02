import { Router } from 'express';
import { API_V1_BASE } from './constants/routes.constant';
import healthRoutes from './modules/health/health.route';

const v1 = Router();
v1.use(healthRoutes);

const router = Router();
router.use(API_V1_BASE, v1);

export default router;
