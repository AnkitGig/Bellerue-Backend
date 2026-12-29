import { Router } from 'express';
import authRoutes from '../modules/auth/auth.routes';
import adminRoutes from './admin.routes';
import customerRoutes from './customer.routes';
import driverRoutes from './driver.routes';
import operatorRoutes from './operator.routes';
import { vehicleCategoryController } from '../modules/vehicle-categories/vehicleCategory.controller';

const router = Router();

router.get('/health', (_req, res) => {
  res.json({ success: true, service: 'bellerue-backend', status: 'ok' });
});

router.get('/vehicle-categories', vehicleCategoryController.listPublic);

router.use('/auth', authRoutes);
router.use('/admin', adminRoutes);
router.use('/operator', operatorRoutes);
router.use('/driver', driverRoutes);
router.use('/customer', customerRoutes);

export default router;
