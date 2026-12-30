import { Router } from 'express';
import { authMiddleware } from '../middlewares/auth.middleware';
import { requireRole } from '../middlewares/role.middleware';
import { validateBody } from '../middlewares/validate.middleware';
import { bookingController } from '../modules/booking/booking.controller';
import { notificationController } from '../modules/notifications/notification.controller';
import { savedAddressController } from '../modules/saved-addresses/savedAddress.controller';
import {
  createSavedAddressSchema,
  updateSavedAddressSchema,
} from '../modules/saved-addresses/savedAddress.schema';
import { tripController } from '../modules/trips/trip.controller';
import { vehicleCategoryController } from '../modules/vehicle-categories/vehicleCategory.controller';

const router = Router();
router.use(authMiddleware, requireRole('CUSTOMER'));

// Services (active vehicle categories for Customer dashboard)
router.get('/services', vehicleCategoryController.listPublic);

// Booking & Dispatch
router.post('/booking/estimate', bookingController.estimate);
router.get('/booking/nearby-drivers', bookingController.nearbyDrivers);
router.post('/booking/request', bookingController.requestRide);
router.get('/booking/active', bookingController.activeRide);
router.post('/booking/:tripId/cancel', bookingController.cancelRide);

// Trips
router.get('/trips', tripController.listCustomer);
router.get('/trips/:id', tripController.getById);

// Saved Addresses (Saved Places)
router.get('/addresses', savedAddressController.list);
router.post('/addresses', validateBody(createSavedAddressSchema), savedAddressController.create);
router.patch('/addresses/:id', validateBody(updateSavedAddressSchema), savedAddressController.update);
router.delete('/addresses/:id', savedAddressController.remove);

// Notifications
router.get('/notifications', notificationController.list);
router.patch('/notifications/read-all', notificationController.markAllRead);

export default router;
