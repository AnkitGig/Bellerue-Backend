import { Router } from 'express';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { uploadOperatorRegistrationDocs } from '../../middlewares/upload.middleware';
import { validateBody } from '../../middlewares/validate.middleware';
import { authController } from './auth.controller';
import { loginSchema, operatorRegisterSchema, refreshSchema, registerSchema } from './auth.schema';

const router = Router();

router.get('/operator/plans', authController.operatorPlans);
router.get('/operator/lookup', authController.lookupOperator);
router.post(
  '/operator/register',
  uploadOperatorRegistrationDocs,
  validateBody(operatorRegisterSchema),
  authController.registerOperator
);

router.post('/login', validateBody(loginSchema), authController.login);
router.post('/register', validateBody(registerSchema), authController.register);
router.post('/refresh', validateBody(refreshSchema), authController.refresh);
router.get('/me', authMiddleware, authController.me);

export default router;
