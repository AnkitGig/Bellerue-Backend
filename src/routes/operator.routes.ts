import { Router } from 'express';
import { authMiddleware } from '../middlewares/auth.middleware';
import { requireRole } from '../middlewares/role.middleware';
import { requireOperatorScope } from '../middlewares/scope.middleware';
import { uploadSingleDocument } from '../middlewares/upload.middleware';
import { validateBody } from '../middlewares/validate.middleware';
import { assignmentController } from '../modules/assignments/assignment.controller';
import { assignVehicleSchema } from '../modules/assignments/assignment.schema';
import { documentController } from '../modules/documents/document.controller';
import { driverController } from '../modules/drivers/driver.controller';
import { membershipController } from '../modules/memberships/membership.controller';
import { notificationController } from '../modules/notifications/notification.controller';
import { operatorController } from '../modules/operators/operator.controller';
import { revenueController } from '../modules/revenue/revenue.controller';
import { tripController } from '../modules/trips/trip.controller';
import { vehicleController } from '../modules/vehicles/vehicle.controller';
import { vehicleSchema } from '../modules/vehicles/vehicle.schema';

const router = Router();
router.use(authMiddleware, requireRole('OPERATOR'), requireOperatorScope);

// Company profile
router.get('/company', operatorController.getById);
router.patch('/company', operatorController.updateOwn);

// Vehicles
router.get('/vehicles', vehicleController.listOperator);
router.post('/vehicles', validateBody(vehicleSchema), vehicleController.create);
router.get('/vehicles/:id', vehicleController.getById);
router.delete('/vehicles/:id', vehicleController.remove);

// Driver requests / memberships
router.get('/driver-requests', membershipController.listByOperator);
router.patch('/driver-requests/:id/status', membershipController.setStatus);

// Drivers
router.get('/drivers/:id', driverController.getById);

// Vehicle assignments
router.get('/assignments', assignmentController.list);
router.post('/assignments', validateBody(assignVehicleSchema), assignmentController.assign);
router.patch('/assignments/:id/end', assignmentController.endToday);
router.delete('/assignments/:id', assignmentController.cancel);

// Trips & Earnings
router.get('/trips', tripController.listOperator);
router.get('/trips/:id', tripController.getById);
router.get('/earnings/summary', revenueController.summary);

// Documents
router.post('/documents', uploadSingleDocument, documentController.upload);
router.patch('/documents/:id/status', documentController.setStatus);

// Notifications
router.get('/notifications', notificationController.list);
router.patch('/notifications/read-all', notificationController.markAllRead);

export default router;
