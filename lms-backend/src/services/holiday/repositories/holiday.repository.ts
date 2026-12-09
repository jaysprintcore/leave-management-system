import { PrismaClient } from '../../../generated/prisma/client';

function utcDate(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

export class HolidayRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async listYear(year: number, includeInactive = false) {
    return this.prisma.holiday.findMany({
      where: {
        deletedAt: null,
        ...(includeInactive ? {} : { isActive: true }),
        date: {
          gte: utcDate(`${year}-01-01`),
          lt: utcDate(`${year + 1}-01-01`),
        },
      },
      orderBy: [{ date: 'asc' }, { id: 'asc' }],
    });
  }

  async listUpcoming(today: string, limit: number) {
    return this.prisma.holiday.findMany({
      where: {
        isActive: true,
        deletedAt: null,
        date: { gte: utcDate(today) },
      },
      orderBy: [{ date: 'asc' }, { id: 'asc' }],
      take: limit,
    });
  }

  async listForCalendar(startDate: Date, endDate: Date) {
    return this.prisma.holiday.findMany({
      where: {
        isActive: true,
        deletedAt: null,
        date: { gte: startDate, lte: endDate },
      },
      orderBy: [{ date: 'asc' }, { id: 'asc' }],
      select: { id: true, date: true, name: true },
    });
  }

  async listMyLeaves(userId: string, startDate: Date, endDate: Date) {
    return this.prisma.leaveRequest.findMany({
      where: {
        userId,
        deletedAt: null,
        status: { in: ['PENDING', 'APPROVED'] },
        startDate: { lte: endDate },
        endDate: { gte: startDate },
      },
      orderBy: [{ startDate: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        startDate: true,
        endDate: true,
        dayType: true,
        status: true,
        days: true,
      },
    });
  }

  async countAffectedLeaveRequests(date: Date) {
    return this.prisma.leaveRequest.count({
      where: {
        deletedAt: null,
        status: { in: ['PENDING', 'APPROVED'] },
        startDate: { lte: date },
        endDate: { gte: date },
      },
    });
  }

  async findNonDeletedByDates(dates: Date[]) {
    return this.prisma.holiday.findMany({
      where: { deletedAt: null, date: { in: dates } },
      select: { date: true },
    });
  }
}
