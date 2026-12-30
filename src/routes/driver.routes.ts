import { Router } from 'express';
import { authMiddleware } from '../middlewares/auth.middleware';
import { requireRole } from '../middlewares/role.middleware';
import { uploadSingleDocument } from '../middlewares/upload.middleware';
import { documentController } from '../modules/documents/document.controller';
import { driverAppController } from '../modules/driver-app/driverApp.controller';
import { membershipController } from '../modules/memberships/membership.controller';
import { notificationController } from '../modules/notifications/notification.controller';
import { tripController } from '../modules/trips/trip.controller';

const router = Router();
router.use(authMiddleware, requireRole('DRIVER'));

// Availability & Location
router.patch('/status', driverAppController.toggleOnline);
router.patch('/location', driverAppController.updateLocation);

// Operator membership application
router.post('/memberships/apply', membershipController.apply);

// Ride lifecycle
router.get('/rides/requests', driverAppController.pendingRequests);
router.post('/rides/:tripId/accept', driverAppController.acceptRide);
router.post('/rides/:tripId/reject', driverAppController.rejectRide);
router.post('/rides/:tripId/arrived', driverAppController.updateRideStatus('ARRIVED'));
router.post('/rides/:tripId/start', driverAppController.updateRideStatus('IN_PROGRESS'));
router.post('/rides/:tripId/complete', driverAppController.updateRideStatus('COMPLETED'));
router.post('/rides/:tripId/cancel', driverAppController.updateRideStatus('CANCELLED'));

// Trips & Documents
router.get('/trips', tripController.listDriver);
router.get('/trips/:id', tripController.getById);
router.post('/documents', uploadSingleDocument, documentController.upload);

// Notifications
router.get('/notifications', notificationController.list);
router.patch('/notifications/read-all', notificationController.markAllRead);

export default router;
