import { Router } from 'express';

import { PrismaService } from '../../../common/database/prisma.config';
import { auth, checkUserRole } from '../../../common/middleware/auth.middleware';
import {
  validateParams,
  validateQuery,
  validateRequest,
} from '../../../common/middleware/validation.middleware';
import { LeaveController } from '../controllers/leave.controller';
import { LeaveRepository } from '../repositories/leave.repository';
import {
  leaveIdParamSchema,
  leavePreviewQuerySchema,
  rejectLeaveSchema,
  submitLeaveSchema,
} from '../schemas/leave.schema';
import { leaveListQuerySchema } from '../schemas/leave-list.schema';
import { LeaveService } from '../services/leave.service';

const prisma = PrismaService.getInstance().client;
const leaveRepository = new LeaveRepository(prisma);
const leaveService = new LeaveService(leaveRepository);
const leaveController = new LeaveController(leaveService);
const router = Router();

router.get('/', auth, validateQuery(leaveListQuerySchema), leaveController.listRequests);
router.get('/balance', auth, leaveController.getBalance);
router.get(
  '/preview',
  auth,
  validateQuery(leavePreviewQuerySchema),
  leaveController.previewRequest,
);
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
