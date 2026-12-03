import { z } from 'zod';

const isoDateSchema = z.iso.date();

export const submitLeaveSchema = z
  .object({
    startDate: isoDateSchema,
    endDate: isoDateSchema,
    reason: z.string().trim().min(1).max(1000),
  })
  .superRefine(({ startDate, endDate }, ctx) => {
    if (endDate < startDate) {
      ctx.addIssue({
        code: 'custom',
        path: ['endDate'],
        message: 'End date must be on or after start date',
      });
    }

    if (startDate.slice(0, 4) !== endDate.slice(0, 4)) {
      ctx.addIssue({
        code: 'custom',
        path: ['endDate'],
        message: 'Leave dates must be within the same year',
      });
    }
  });

export const rejectLeaveSchema = z.object({
  reason: z.string().trim().min(1).max(1000),
});

export const leaveIdParamSchema = z.object({
  id: z.uuid(),
});
