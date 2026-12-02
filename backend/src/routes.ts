import { Router } from 'express';
import healthRoutes from './modules/health/health.route';

const router = Router();

router.use(healthRoutes);

export default router;
