import { z } from 'zod';

import { paginationSchema } from '../../../common/utils/pagination.util';

export const leaveListQuerySchema = paginationSchema
  .extend({
    sort: z.enum(['createdAt', 'startDate', 'endDate', 'status', 'days']).default('createdAt'),
    status: z.enum(['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED', 'ALL']).optional(),
    startDate: z.iso.date().optional(),
    endDate: z.iso.date().optional(),
    year: z.coerce.number().int().min(1900).max(9999).optional(),
    employeeId: z.uuid().optional(),
  })
  .superRefine((query, ctx) => {
    if (query.startDate && query.endDate && query.endDate < query.startDate) {
      ctx.addIssue({
        code: 'custom',
        path: ['endDate'],
        message: 'End date filter must be on or after start date filter',
      });
    }
  });

export type LeaveListQuery = z.infer<typeof leaveListQuerySchema>;
