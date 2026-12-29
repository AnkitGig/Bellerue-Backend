import { Router } from 'express';
import { authMiddleware } from '../middlewares/auth.middleware';
import { requireRole } from '../middlewares/role.middleware';
import { validateBody } from '../middlewares/validate.middleware';
import { uploadCategoryImage } from '../middlewares/upload.middleware';
import { documentController } from '../modules/documents/document.controller';
import { driverController } from '../modules/drivers/driver.controller';
import { notificationController } from '../modules/notifications/notification.controller';
import { operatorController } from '../modules/operators/operator.controller';
import { createOperatorSchema, updateOperatorStatusSchema } from '../modules/operators/operator.schema';
import { revenueController } from '../modules/revenue/revenue.controller';
import { settingController } from '../modules/settings/setting.controller';
import { tripController } from '../modules/trips/trip.controller';
import { vehicleController } from '../modules/vehicles/vehicle.controller';
import { vehicleStatusSchema } from '../modules/vehicles/vehicle.schema';
import { vehicleCategoryController } from '../modules/vehicle-categories/vehicleCategory.controller';

const router = Router();
router.use(authMiddleware, requireRole('SUPER_ADMIN'));

// Operators
router.get('/operators', operatorController.list);
router.post('/operators', validateBody(createOperatorSchema), operatorController.create);
router.get('/operators/:id', operatorController.getById);
router.patch('/operators/:id/status', validateBody(updateOperatorStatusSchema), operatorController.setStatus);

// Vehicles
router.get('/vehicles', vehicleController.listAdmin);
router.get('/vehicles/:id', vehicleController.getById);
router.patch('/vehicles/:id/status', validateBody(vehicleStatusSchema), vehicleController.setStatus);

// Vehicle Categories
router.get('/vehicle-categories', vehicleCategoryController.listAdmin);
router.post('/vehicle-categories', uploadCategoryImage, vehicleCategoryController.create);
router.get('/vehicle-categories/:id', vehicleCategoryController.getById);
router.patch('/vehicle-categories/:id', uploadCategoryImage, vehicleCategoryController.update);
router.delete('/vehicle-categories/:id', vehicleCategoryController.remove);

// Drivers
router.get('/drivers', driverController.list);
router.get('/drivers/:id', driverController.getById);

// Trips
router.get('/trips', tripController.listAdmin);
router.get('/trips/:id', tripController.getById);

// Documents
router.patch('/documents/:id/status', documentController.setStatus);

// Revenue & Finance
router.get('/revenue/summary', revenueController.summary);

// Notifications
router.get('/notifications', notificationController.list);
router.patch('/notifications/read-all', notificationController.markAllRead);

// Settings
router.get('/settings', settingController.get);
router.patch('/settings', settingController.update);

export default router;
