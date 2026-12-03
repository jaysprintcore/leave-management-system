import { Router } from 'express';

import { PrismaService } from '../../config/prisma.config';
import { auth, checkUserRole } from '../../middleware/auth.middleware';
import { validateParams, validateRequest } from '../../middleware/validation.middleware';
import { LeaveController } from './leave.controller';
import { leaveIdParamSchema, rejectLeaveSchema, submitLeaveSchema } from './leave.schema';
import { LeaveService } from './leave.service';

const prisma = PrismaService.getInstance().client;
const leaveService = new LeaveService(prisma);
const leaveController = new LeaveController(leaveService);
const router = Router();

router.get('/', auth, leaveController.listRequests);
router.get('/balance', auth, leaveController.getBalance);
router.post('/', auth, validateRequest(submitLeaveSchema), leaveController.submitRequest);
router.post('/:id/cancel', auth, validateParams(leaveIdParamSchema), leaveController.cancelRequest);
router.post(
  '/:id/approve',
  auth,
  checkUserRole(['ADMIN']),
  validateParams(leaveIdParamSchema),
  leaveController.approveRequest,
);
router.post(
  '/:id/reject',
  auth,
  checkUserRole(['ADMIN']),
  validateParams(leaveIdParamSchema),
  validateRequest(rejectLeaveSchema),
  leaveController.rejectRequest,
);

export default router;
