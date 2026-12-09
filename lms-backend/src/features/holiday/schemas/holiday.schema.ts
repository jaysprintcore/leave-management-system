import { z } from 'zod';

function isYearAllowed(year: number): boolean {
  const currentYear = new Date().getUTCFullYear();
  return year >= currentYear - 1 && year <= currentYear + 2;
}

export const holidayDateSchema = z.iso
  .date()
  .refine(
    date => isYearAllowed(Number(date.slice(0, 4))),
    'Date must be between last year and two years from now',
  );

const holidayNameSchema = z.string().trim().min(2).max(100);
const holidayDescriptionSchema = z
  .string()
  .trim()
  .max(255)
  .nullable()
  .optional()
  .transform(value => (value === '' ? null : value));

export const createHolidaySchema = z
  .object({
    date: holidayDateSchema,
    name: holidayNameSchema,
    description: holidayDescriptionSchema,
  })
  .strict();

export const updateHolidaySchema = z
  .object({
    date: holidayDateSchema.optional(),
    name: holidayNameSchema.optional(),
    description: holidayDescriptionSchema,
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine(input => Object.keys(input).length > 0, 'Provide at least one field to update');

export const bulkHolidayRequestSchema = z
  .object({
    holidays: z.array(z.unknown()).min(1).max(100),
  })
  .strict();

export const holidayIdParamSchema = z.object({ id: z.uuid() });

export const holidayListQuerySchema = z
  .object({
    year: z.coerce.number().int().optional(),
    upcoming: z.coerce.number().int().min(1).max(20).optional(),
  })
  .strict()
  .superRefine((query, ctx) => {
    if (query.year !== undefined && query.upcoming !== undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['upcoming'],
        message: 'year and upcoming cannot be used together',
      });
    }

    if (query.year !== undefined && !isYearAllowed(query.year)) {
      ctx.addIssue({
        code: 'custom',
        path: ['year'],
        message: 'Year must be between last year and two years from now',
      });
    }
  });

export const holidayAdminListQuerySchema = z
  .object({ year: z.coerce.number().int().optional() })
  .strict()
  .superRefine((query, ctx) => {
    if (query.year !== undefined && !isYearAllowed(query.year)) {
      ctx.addIssue({
        code: 'custom',
        path: ['year'],
        message: 'Year must be between last year and two years from now',
      });
    }
  });

export const holidayImpactQuerySchema = z.object({ date: holidayDateSchema }).strict();

export const calendarQuerySchema = z
  .object({
    year: z.coerce.number().int(),
    month: z.coerce.number().int().min(1).max(12),
  })
  .strict()
  .superRefine(({ year }, ctx) => {
    if (!isYearAllowed(year)) {
      ctx.addIssue({
        code: 'custom',
        path: ['year'],
        message: 'Year must be between last year and two years from now',
      });
    }
  });

export type CreateHolidayInput = z.infer<typeof createHolidaySchema>;
export type UpdateHolidayInput = z.infer<typeof updateHolidaySchema>;
export type HolidayListQuery = z.infer<typeof holidayListQuerySchema>;
export type HolidayAdminListQuery = z.infer<typeof holidayAdminListQuerySchema>;
export type HolidayImpactQuery = z.infer<typeof holidayImpactQuerySchema>;
export type CalendarQuery = z.infer<typeof calendarQuerySchema>;
