import { Router } from 'express';
import { API_V1_BASE } from './constants/routes.constant';
import authRoutes from './modules/auth/auth.route';
import healthRoutes from './modules/health/health.route';
import productsRoutes from './modules/products/products.route';
import outletProductsRoutes from './modules/outletProducts/outletProducts.route';
import inventoryRoutes from './modules/inventory/inventory.route';
import salesRoutes from './modules/sales/sales.route';
import auditRoutes from './modules/audit/audit.route';
import reportsRoutes from './modules/reports/reports.route';
import usersRoutes from './modules/users/users.route';
import rolesRoutes from './modules/roles/roles.route';
import outletsRoutes from './modules/outlets/outlets.route';

const v1 = Router();
v1.use(healthRoutes);
v1.use(authRoutes);
v1.use(outletsRoutes);
v1.use(rolesRoutes);
v1.use(usersRoutes);
v1.use(productsRoutes);
v1.use(outletProductsRoutes);
v1.use(inventoryRoutes);
v1.use(salesRoutes);
v1.use(auditRoutes);
v1.use(reportsRoutes);

const router = Router();
router.use(API_V1_BASE, v1);

export default router;
