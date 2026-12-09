import { Router } from 'express';

import { PrismaService } from '../../../common/database/prisma.config';
import { auth, checkUserRole } from '../../../common/middleware/auth.middleware';
import {
  authRateLimiter,
  forgotPasswordStrictRateLimiter,
  loginRateLimiter,
  passwordResetEmailRateLimiter,
  profilePictureRateLimiter,
} from '../../../common/middleware/security.middleware';
import {
  validateParams,
  validateQuery,
  validateRequest,
} from '../../../common/middleware/validation.middleware';
import { UserController } from '../controllers/user.controller';
import { parseProfilePicture } from '../middleware/profile-picture-upload.middleware';
import { UserRepository } from '../repositories/user.repository';
import {
  changePasswordSchema,
  createEmployeeSchema,
  forgotPasswordSchema,
  loginSchema,
  refreshTokenSchema,
  registerSchema,
  resetPasswordSchema,
  updateEmployeeStatusSchema,
  updateLeaveSettingsSchema,
  updateProfileSchema,
  userIdParamSchema,
  validateResetPasswordQuerySchema,
} from '../schemas/user.schema';
import { userListQuerySchema } from '../schemas/user-list.schema';
import { PasswordResetMailService } from '../services/password-reset-mail.service';
import { UserService } from '../services/user.service';
import { createStorageService } from '../storage/storage.factory';

// Dependency Injection
const prismaService = PrismaService.getInstance();
const prisma = prismaService.client; // Get the PrismaClient instance
const userRepository = new UserRepository(prisma);
const userService = new UserService(
  userRepository,
  new PasswordResetMailService(),
  createStorageService(),
);
const userController = new UserController(userService);

const router = Router();

router.get('/', userController.heartbeat);
router.post('/register', authRateLimiter, validateRequest(registerSchema), userController.register);
router.post('/login', loginRateLimiter, validateRequest(loginSchema), userController.login);
router.post(
  '/refresh',
  authRateLimiter,
  validateRequest(refreshTokenSchema),
  userController.refreshSession,
);
router.post('/logout', authRateLimiter, validateRequest(refreshTokenSchema), userController.logout);
router.post(
  '/forgot-password',
  forgotPasswordStrictRateLimiter,
  validateRequest(forgotPasswordSchema),
  passwordResetEmailRateLimiter,
  userController.forgotPassword,
);
router.get(
  '/reset-password/validate',
  authRateLimiter,
  validateQuery(validateResetPasswordQuerySchema),
  userController.validateResetPassword,
);
router.post(
  '/reset-password',
  authRateLimiter,
  validateRequest(resetPasswordSchema),
  userController.resetPassword,
);

router.get('/profile', auth, userController.getProfile);
router.patch('/profile', auth, validateRequest(updateProfileSchema), userController.updateProfile);
router.post(
  '/profile/picture',
  auth,
  profilePictureRateLimiter,
  parseProfilePicture,
  userController.updateProfilePicture,
);
router.delete('/profile/picture', auth, userController.removeProfilePicture);
router.post(
  '/change-password',
  auth,
  authRateLimiter,
  validateRequest(changePasswordSchema),
  userController.changePassword,
);
router.get(
  '/admin/users',
  auth,
  checkUserRole(['ADMIN']),
  validateQuery(userListQuerySchema),
  userController.listEmployees,
);
router.get(
  '/admin/users/:id',
  auth,
  checkUserRole(['ADMIN']),
  validateParams(userIdParamSchema),
  userController.getEmployeeDetails,
);
router.patch(
  '/admin/users/:id/status',
  auth,
  checkUserRole(['ADMIN']),
  validateParams(userIdParamSchema),
  validateRequest(updateEmployeeStatusSchema),
  userController.updateEmployeeStatus,
);
router.get(
  '/admin/leave-settings',
  auth,
  checkUserRole(['ADMIN']),
  userController.getLeaveSettings,
);
router.put(
  '/admin/leave-settings',
  auth,
  checkUserRole(['ADMIN']),
  validateRequest(updateLeaveSettingsSchema),
  userController.updateLeaveSettings,
);
router.post(
  '/admin/users',
  auth,
  checkUserRole(['ADMIN']),
  validateRequest(createEmployeeSchema),
  userController.createEmployee,
);
router.delete(
  '/:id',
  auth,
  checkUserRole(['ADMIN']),
  validateParams(userIdParamSchema),
  userController.deleteEmployee,
);

export default router;
