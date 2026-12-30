import { Router } from 'express';
import { authMiddleware } from '../../middlewares/auth.middleware';
import {
  uploadAvatar,
  uploadDriverRegistrationDocs,
  uploadOperatorRegistrationDocs,
} from '../../middlewares/upload.middleware';
import { validateBody } from '../../middlewares/validate.middleware';
import { authController } from './auth.controller';
import {
  changePasswordSchema,
  driverRegisterSchema,
  forgotPasswordSchema,
  loginSchema,
  operatorRegisterSchema,
  refreshSchema,
  registerSchema,
  resetPasswordSchema,
  updateProfileSchema,
} from './auth.schema';

const router = Router();

router.get('/operator/plans', authController.operatorPlans);
router.get('/operator/lookup', authController.lookupOperator);
router.get('/operators/search', authController.searchOperators);
router.post(
  '/operator/register',
  uploadOperatorRegistrationDocs,
  validateBody(operatorRegisterSchema),
  authController.registerOperator
);
router.post(
  '/driver/register',
  uploadDriverRegistrationDocs,
  validateBody(driverRegisterSchema),
  authController.registerDriver
);

router.post('/login', validateBody(loginSchema), authController.login);
router.post('/register', validateBody(registerSchema), authController.register);
router.post('/refresh', validateBody(refreshSchema), authController.refresh);
router.get('/me', authMiddleware, authController.me);
router.patch(
  '/profile',
  authMiddleware,
  uploadAvatar,
  validateBody(updateProfileSchema),
  authController.updateProfile
);
router.post(
  '/change-password',
  authMiddleware,
  validateBody(changePasswordSchema),
  authController.changePassword
);
router.post(
  '/forgot-password',
  validateBody(forgotPasswordSchema),
  authController.forgotPassword
);
router.post(
  '/reset-password',
  validateBody(resetPasswordSchema),
  authController.resetPassword
);

export default router;
