import { Router } from 'express';

import { PrismaService } from '../../../config/prisma.config';
import { auth, checkUserRole } from '../../../middleware/auth.middleware';
import { authRateLimiter } from '../../../middleware/security.middleware';
import {
  validateParams,
  validateQuery,
  validateRequest,
} from '../../../middleware/validation.middleware';
import { UserController } from '../controllers/user.controller';
import { UserRepository } from '../repositories/user.repository';
import {
  createEmployeeSchema,
  loginSchema,
  registerSchema,
  updateEmployeeStatusSchema,
  updateLeaveSettingsSchema,
  userIdParamSchema,
} from '../schemas/user.schema';
import { userListQuerySchema } from '../schemas/user-list.schema';
import { UserService } from '../services/user.service';

// Dependency Injection
const prismaService = PrismaService.getInstance();
const prisma = prismaService.client; // Get the PrismaClient instance
const userRepository = new UserRepository(prisma);
const userService = new UserService(userRepository);
const userController = new UserController(userService);

const router = Router();

router.get('/', userController.heartbeat);
router.post('/register', authRateLimiter, validateRequest(registerSchema), userController.register);
router.post('/login', authRateLimiter, validateRequest(loginSchema), userController.login);

router.get('/profile', auth, userController.getProfile);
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
