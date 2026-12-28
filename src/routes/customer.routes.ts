import { Router } from 'express';
import { authMiddleware } from '../middlewares/auth.middleware';
import { requireRole } from '../middlewares/role.middleware';
import { bookingController } from '../modules/booking/booking.controller';
import { notificationController } from '../modules/notifications/notification.controller';
import { tripController } from '../modules/trips/trip.controller';

const router = Router();
router.use(authMiddleware, requireRole('CUSTOMER'));

// Booking & Dispatch
router.post('/booking/estimate', bookingController.estimate);
router.get('/booking/nearby-drivers', bookingController.nearbyDrivers);
router.post('/booking/request', bookingController.requestRide);
router.get('/booking/active', bookingController.activeRide);
router.post('/booking/:tripId/cancel', bookingController.cancelRide);

// Trips
router.get('/trips', tripController.listCustomer);
router.get('/trips/:id', tripController.getById);

// Notifications
router.get('/notifications', notificationController.list);
router.patch('/notifications/read-all', notificationController.markAllRead);

export default router;
