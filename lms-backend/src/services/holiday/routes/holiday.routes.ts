import { Router } from 'express';

import { PrismaService } from '../../../common/database/prisma.config';
import { auth, checkUserRole } from '../../../common/middleware/auth.middleware';
import {
  validateParams,
  validateQuery,
  validateRequest,
} from '../../../common/middleware/validation.middleware';
import { HolidayController } from '../controllers/holiday.controller';
import { HolidayRepository } from '../repositories/holiday.repository';
import {
  bulkHolidayRequestSchema,
  calendarQuerySchema,
  createHolidaySchema,
  holidayAdminListQuerySchema,
  holidayIdParamSchema,
  holidayImpactQuerySchema,
  holidayListQuerySchema,
  updateHolidaySchema,
} from '../schemas/holiday.schema';
import { HolidayService } from '../services/holiday.service';

const prisma = PrismaService.getInstance().client;
const holidayRepository = new HolidayRepository(prisma);
const holidayService = new HolidayService(prisma, holidayRepository);
const holidayController = new HolidayController(holidayService);
const router = Router();

router.get('/holidays', auth, validateQuery(holidayListQuerySchema), holidayController.listPublic);
router.get('/calendar', auth, validateQuery(calendarQuerySchema), holidayController.getCalendar);

router.get(
  '/admin/holidays',
  auth,
  checkUserRole(['ADMIN']),
  validateQuery(holidayAdminListQuerySchema),
  holidayController.listAdmin,
);
router.get(
  '/admin/holidays/impact',
  auth,
  checkUserRole(['ADMIN']),
  validateQuery(holidayImpactQuerySchema),
  holidayController.getImpact,
);
router.post(
  '/admin/holidays/bulk',
  auth,
  checkUserRole(['ADMIN']),
  validateRequest(bulkHolidayRequestSchema),
  holidayController.createBulk,
);
router.post(
  '/admin/holidays',
  auth,
  checkUserRole(['ADMIN']),
  validateRequest(createHolidaySchema),
  holidayController.create,
);
router.put(
  '/admin/holidays/:id',
  auth,
  checkUserRole(['ADMIN']),
  validateParams(holidayIdParamSchema),
  validateRequest(updateHolidaySchema),
  holidayController.update,
);
router.delete(
  '/admin/holidays/:id',
  auth,
  checkUserRole(['ADMIN']),
  validateParams(holidayIdParamSchema),
  holidayController.remove,
);

export default router;
