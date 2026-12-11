import { z } from 'zod';

const isoDateSchema = z.iso.date();

export const submitLeaveSchema = z
  .object({
    startDate: isoDateSchema,
    endDate: isoDateSchema,
    reason: z.string().trim().min(1).max(1000),
    dayType: z.enum(['FULL', 'HALF_FIRST', 'HALF_SECOND']).default('FULL'),
  })
  .superRefine(({ startDate, endDate, dayType }, ctx) => {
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

    if (dayType !== 'FULL' && startDate !== endDate) {
      ctx.addIssue({
        code: 'custom',
        path: ['endDate'],
        message: 'Half-day leave must be for a single date',
      });
    }
  });

export const leavePreviewQuerySchema = z
  .object({
    startDate: isoDateSchema,
    endDate: isoDateSchema,
    dayType: z.enum(['FULL', 'HALF_FIRST', 'HALF_SECOND']).default('FULL'),
  })
  .strict()
  .superRefine(({ startDate, endDate, dayType }, ctx) => {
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

    if (dayType !== 'FULL' && startDate !== endDate) {
      ctx.addIssue({
        code: 'custom',
        path: ['endDate'],
        message: 'Half-day leave must be for a single date',
      });
    }
  });

export type SubmitLeaveInput = z.infer<typeof submitLeaveSchema>;
export type LeavePreviewQuery = z.infer<typeof leavePreviewQuerySchema>;

export const rejectLeaveSchema = z.object({
  reason: z.string().trim().min(1).max(1000),
});

export const leaveIdParamSchema = z.object({
  id: z.uuid(),
});
