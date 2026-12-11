import { unifiedResponse } from 'uni-response';

import { HttpError } from '../../../common/utils/http-error';
import { Prisma, PrismaClient } from '../../../generated/prisma/client';
import { HolidayRepository } from '../repositories/holiday.repository';
import {
  type CalendarQuery,
  type CreateHolidayInput,
  createHolidaySchema,
  type HolidayAdminListQuery,
  type HolidayImpactQuery,
  type HolidayListQuery,
  type UpdateHolidayInput,
} from '../schemas/holiday.schema';

export interface HolidayBulkItemError {
  index: number;
  messages: string[];
}

export class HolidayBulkError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly itemErrors: HolidayBulkItemError[],
  ) {
    super(message);
    this.name = 'HolidayBulkError';
  }
}

function toUtcDate(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function dateOnly(value: Date): string {
  return value.toISOString().slice(0, 10);
}

function serializeHoliday<T extends { date: Date }>(
  holiday: T,
): Omit<T, 'date'> & { date: string } {
  const { date, ...rest } = holiday;
  return { ...rest, date: dateOnly(date) };
}

function auditValue(holiday: {
  id: string;
  date: Date;
  name: string;
  description: string | null;
  isActive: boolean;
  createdById: string | null;
  deletedAt: Date | null;
}) {
  return {
    id: holiday.id,
    date: dateOnly(holiday.date),
    name: holiday.name,
    description: holiday.description,
    isActive: holiday.isActive,
    createdById: holiday.createdById,
    deletedAt: holiday.deletedAt?.toISOString() ?? null,
  };
}

function isUniqueConstraintError(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

export class HolidayService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly holidayRepository: HolidayRepository,
  ) {}

  async listPublic(query: HolidayListQuery) {
    if (query.upcoming !== undefined) {
      const holidays = await this.holidayRepository.listUpcoming(
        dateOnly(new Date()),
        query.upcoming,
      );
      return unifiedResponse(true, 'Upcoming holidays found', holidays.map(serializeHoliday));
    }

    const year = query.year ?? new Date().getUTCFullYear();
    const holidays = await this.holidayRepository.listYear(year);
    return unifiedResponse(true, 'Holidays found', holidays.map(serializeHoliday));
  }

  async listAdmin(query: HolidayAdminListQuery) {
    const year = query.year ?? new Date().getUTCFullYear();
    const holidays = await this.holidayRepository.listYear(year, true);
    return unifiedResponse(true, 'Holidays found', holidays.map(serializeHoliday));
  }

  async getCalendar(userId: string, query: CalendarQuery) {
    const monthStart = new Date(Date.UTC(query.year, query.month - 1, 1));
    const monthEnd = new Date(Date.UTC(query.year, query.month, 0));
    const [holidays, leaves] = await Promise.all([
      this.holidayRepository.listForCalendar(monthStart, monthEnd),
      this.holidayRepository.listMyLeaves(userId, monthStart, monthEnd),
    ]);

    return unifiedResponse(true, 'Calendar data found', {
      holidays: holidays.map(holiday => ({
        id: holiday.id,
        date: dateOnly(holiday.date),
        name: holiday.name,
      })),
      myLeaves: leaves.map(leave => ({
        ...leave,
        startDate: dateOnly(leave.startDate),
        endDate: dateOnly(leave.endDate),
        days: leave.days.toNumber(),
      })),
    });
  }

  async getImpact(query: HolidayImpactQuery) {
    const affectedLeaveCount = await this.holidayRepository.countAffectedLeaveRequests(
      toUtcDate(query.date),
    );
    return unifiedResponse(true, 'Holiday impact found', { affectedLeaveCount });
  }

  async create(input: CreateHolidayInput, actorId: string) {
    try {
      const created = await this.prisma.$transaction(async tx => {
        const existing = await tx.holiday.findFirst({
          where: { date: toUtcDate(input.date), deletedAt: null },
          select: { id: true },
        });
        if (existing) {
          throw new HttpError(409, 'A holiday already exists on this date');
        }

        const holiday = await tx.holiday.create({
          data: {
            date: toUtcDate(input.date),
            name: input.name,
            description: input.description ?? null,
            createdById: actorId,
          },
        });
        await tx.auditLog.create({
          data: {
            actorId,
            entityType: 'HOLIDAY',
            entityId: holiday.id,
            action: 'HOLIDAY_CREATED',
            oldValue: Prisma.DbNull,
            newValue: auditValue(holiday),
          },
        });
        return holiday;
      });

      return unifiedResponse(true, 'Holiday created', {
        ...serializeHoliday(created),
        affectedLeaveCount: 0,
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new HttpError(409, 'A holiday already exists on this date');
      }
      throw error;
    }
  }

  async update(id: string, input: UpdateHolidayInput, actorId: string) {
    try {
      const updated = await this.prisma.$transaction(async tx => {
        const current = await tx.holiday.findFirst({
          where: { id, deletedAt: null },
        });
        if (!current) {
          throw new HttpError(404, 'Holiday not found');
        }

        const affectedLeaveCount = await tx.leaveRequest.count({
          where: {
            deletedAt: null,
            status: { in: ['PENDING', 'APPROVED'] },
            startDate: { lte: current.date },
            endDate: { gte: current.date },
          },
        });
        const next = await tx.holiday.update({
          where: { id },
          data: {
            ...(input.date !== undefined ? { date: toUtcDate(input.date) } : {}),
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(input.description !== undefined ? { description: input.description } : {}),
            ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
          },
        });
        const action =
          input.isActive !== undefined && input.isActive !== current.isActive
            ? input.isActive
              ? 'HOLIDAY_ACTIVATED'
              : 'HOLIDAY_DEACTIVATED'
            : 'HOLIDAY_UPDATED';
        await tx.auditLog.create({
          data: {
            actorId,
            entityType: 'HOLIDAY',
            entityId: id,
            action,
            oldValue: auditValue(current),
            newValue: auditValue(next),
          },
        });

        return { holiday: next, affectedLeaveCount };
      });

      return unifiedResponse(true, 'Holiday updated', {
        ...serializeHoliday(updated.holiday),
        affectedLeaveCount: updated.affectedLeaveCount,
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new HttpError(409, 'A holiday already exists on this date');
      }
      throw error;
    }
  }

  async remove(id: string, actorId: string) {
    const deleted = await this.prisma.$transaction(async tx => {
      const current = await tx.holiday.findFirst({
        where: { id, deletedAt: null },
      });
      if (!current) {
        throw new HttpError(404, 'Holiday not found');
      }

      const affectedLeaveCount = await tx.leaveRequest.count({
        where: {
          deletedAt: null,
          status: { in: ['PENDING', 'APPROVED'] },
          startDate: { lte: current.date },
          endDate: { gte: current.date },
        },
      });
      const next = await tx.holiday.update({
        where: { id },
        data: { deletedAt: new Date() },
      });
      await tx.auditLog.create({
        data: {
          actorId,
          entityType: 'HOLIDAY',
          entityId: id,
          action: 'HOLIDAY_DELETED',
          oldValue: auditValue(current),
          newValue: auditValue(next),
        },
      });

      return { holiday: next, affectedLeaveCount };
    });

    return unifiedResponse(true, 'Holiday deleted', {
      ...serializeHoliday(deleted.holiday),
      affectedLeaveCount: deleted.affectedLeaveCount,
    });
  }

  async createBulk(items: unknown[], actorId: string) {
    // Validate all rows and collect indexed errors before opening a write
    // transaction, so malformed input never results in a partial import.
    const parsed: Array<{ index: number; input: CreateHolidayInput }> = [];
    const errorsByIndex = new Map<number, string[]>();
    const addItemError = (index: number, message: string) => {
      const messages = errorsByIndex.get(index) ?? [];
      messages.push(message);
      errorsByIndex.set(index, messages);
    };

    items.forEach((item, index) => {
      const result = createHolidaySchema.safeParse(item);
      if (!result.success) {
        result.error.issues.forEach(issue => {
          addItemError(index, `${issue.path.join('.') || 'item'}: ${issue.message}`);
        });
        return;
      }
      parsed.push({ index, input: result.data });
    });

    const indexesByDate = new Map<string, number[]>();
    parsed.forEach(({ index, input }) => {
      const indexes = indexesByDate.get(input.date) ?? [];
      indexes.push(index);
      indexesByDate.set(input.date, indexes);
    });
    for (const [date, indexes] of indexesByDate) {
      if (indexes.length > 1) {
        indexes.forEach(index =>
          addItemError(index, `Date ${date} appears more than once in this upload`),
        );
      }
    }

    const existing = await this.holidayRepository.findNonDeletedByDates(
      [...indexesByDate.keys()].map(toUtcDate),
    );
    const existingDates = new Set(existing.map(holiday => dateOnly(holiday.date)));
    for (const { index, input } of parsed) {
      if (existingDates.has(input.date)) {
        addItemError(index, `A holiday already exists on ${input.date}`);
      }
    }

    const hasInputDuplicates = [...indexesByDate.values()].some(indexes => indexes.length > 1);
    if (errorsByIndex.size > 0) {
      throw new HolidayBulkError(
        existingDates.size > 0 || hasInputDuplicates ? 409 : 400,
        'No holidays were created. Review the item errors.',
        [...errorsByIndex].map(([index, messages]) => ({ index: index + 1, messages })),
      );
    }

    try {
      // Recheck dates inside the transaction to catch races, then create each
      // holiday and audit record together; any failure rolls back the batch.
      const createdCount = await this.prisma.$transaction(async tx => {
        const existingInTransaction = await tx.holiday.findMany({
          where: {
            deletedAt: null,
            date: { in: parsed.map(({ input }) => toUtcDate(input.date)) },
          },
          select: { date: true },
        });
        const transactionExistingDates = new Set(
          existingInTransaction.map(holiday => dateOnly(holiday.date)),
        );
        if (transactionExistingDates.size > 0) {
          throw new HolidayBulkError(
            409,
            'No holidays were created. Review the item errors.',
            parsed
              .filter(({ input }) => transactionExistingDates.has(input.date))
              .map(({ index, input }) => ({
                index: index + 1,
                messages: [`A holiday already exists on ${input.date}`],
              })),
          );
        }

        for (const { input } of parsed) {
          const holiday = await tx.holiday.create({
            data: {
              date: toUtcDate(input.date),
              name: input.name,
              description: input.description ?? null,
              createdById: actorId,
            },
          });
          await tx.auditLog.create({
            data: {
              actorId,
              entityType: 'HOLIDAY',
              entityId: holiday.id,
              action: 'HOLIDAY_BULK_CREATED',
              oldValue: Prisma.DbNull,
              newValue: auditValue(holiday),
            },
          });
        }

        return parsed.length;
      });

      return unifiedResponse(true, 'Holidays created', { createdCount });
    } catch (error) {
      if (error instanceof HolidayBulkError) {
        throw error;
      }
      if (isUniqueConstraintError(error)) {
        const collisions = await this.holidayRepository.findNonDeletedByDates(
          parsed.map(({ input }) => toUtcDate(input.date)),
        );
        const collisionDates = new Set(collisions.map(holiday => dateOnly(holiday.date)));
        const itemErrors = parsed
          .filter(({ input }) => collisionDates.has(input.date))
          .map(({ index, input }) => ({
            index: index + 1,
            messages: [`A holiday already exists on ${input.date}`],
          }));
        throw new HolidayBulkError(
          409,
          'No holidays were created. Review the item errors.',
          itemErrors.length > 0
            ? itemErrors
            : [{ index: 1, messages: ['A date conflicts with an existing holiday.'] }],
        );
      }
      throw error;
    }
  }
}
