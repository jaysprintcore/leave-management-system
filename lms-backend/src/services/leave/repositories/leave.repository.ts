import { Prisma, type PrismaClient } from '../../../generated/prisma/client';

export class LeaveRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findRequests(
    where: Prisma.LeaveRequestWhereInput,
    orderBy: Prisma.LeaveRequestOrderByWithRelationInput[],
    skip: number,
    take: number,
  ) {
    const [requests, total] = await Promise.all([
      this.prisma.leaveRequest.findMany({
        where,
        include: {
          user: { select: { id: true, fullName: true, email: true } },
        },
        orderBy,
        skip,
        take,
      }),
      this.prisma.leaveRequest.count({ where }),
    ]);

    return { requests, total };
  }

  findBalance(userId: string, year: number) {
    return this.prisma.leaveBalance.findFirst({
      where: { userId, year, deletedAt: null },
    });
  }

  findActiveHolidays(startDate: Date, endDate: Date) {
    return this.prisma.holiday.findMany({
      where: {
        isActive: true,
        deletedAt: null,
        date: { gte: startDate, lte: endDate },
      },
      select: { date: true, name: true },
    });
  }

  transaction<T>(work: (repository: LeaveTransactionRepository) => Promise<T>) {
    return this.prisma.$transaction(tx => work(new LeaveTransactionRepository(tx)));
  }
}

class LeaveTransactionRepository {
  constructor(private readonly tx: Prisma.TransactionClient) {}

  async lockActiveUser(userId: string, adminOnly = false): Promise<boolean> {
    const rows = adminOnly
      ? await this.tx.$queryRaw<{ id: string }[]>`
          SELECT "id" FROM "users"
          WHERE "id" = ${userId} AND "role" = 'ADMIN'
            AND "is_active" = true AND "deleted_at" IS NULL
          FOR UPDATE
        `
      : await this.tx.$queryRaw<{ id: string }[]>`
          SELECT "id" FROM "users"
          WHERE "id" = ${userId} AND "is_active" = true AND "deleted_at" IS NULL
          FOR UPDATE
        `;

    return rows.length > 0;
  }

  findBalanceReference(userId: string, year: number) {
    return this.tx.leaveBalance.findFirst({
      where: { userId, year, deletedAt: null },
      select: { id: true },
    });
  }

  async lockBalance(balanceId: string) {
    await this.tx.$queryRaw`
      SELECT "id" FROM "leave_balances"
      WHERE "id" = ${balanceId} AND "deleted_at" IS NULL
      FOR UPDATE
    `;

    return this.tx.leaveBalance.findFirst({
      where: { id: balanceId, deletedAt: null },
    });
  }

  async lockLeaveRequest(requestId: string) {
    await this.tx.$queryRaw`
      SELECT "id" FROM "leave_requests"
      WHERE "id" = ${requestId} AND "deleted_at" IS NULL
      FOR UPDATE
    `;
  }

  findLeaveRequest(requestId: string, userId?: string) {
    return this.tx.leaveRequest.findFirst({
      where: {
        id: requestId,
        ...(userId ? { userId } : {}),
        deletedAt: null,
      },
    });
  }

  findActiveHolidays(startDate: Date, endDate: Date) {
    return this.tx.holiday.findMany({
      where: {
        isActive: true,
        deletedAt: null,
        date: { gte: startDate, lte: endDate },
      },
      select: { date: true, name: true },
    });
  }

  findOverlappingRequests(userId: string, startDate: Date, endDate: Date) {
    return this.tx.leaveRequest.findMany({
      where: {
        userId,
        deletedAt: null,
        status: { in: ['PENDING', 'APPROVED'] },
        startDate: { lte: endDate },
        endDate: { gte: startDate },
      },
      select: { dayType: true },
    });
  }

  createLeaveRequest(data: Prisma.LeaveRequestUncheckedCreateInput) {
    return this.tx.leaveRequest.create({
      data,
      include: {
        user: { select: { id: true, fullName: true, email: true } },
      },
    });
  }

  updateLeaveRequest(id: string, data: Prisma.LeaveRequestUpdateInput) {
    return this.tx.leaveRequest.update({
      where: { id },
      data,
      include: {
        user: { select: { id: true, fullName: true, email: true } },
      },
    });
  }

  updateBalance(id: string, data: Prisma.LeaveBalanceUpdateInput) {
    return this.tx.leaveBalance.update({ where: { id }, data });
  }

  createBalanceTransaction(data: Prisma.LeaveBalanceTransactionUncheckedCreateInput) {
    return this.tx.leaveBalanceTransaction.create({ data });
  }

  createAuditLog(data: Prisma.AuditLogUncheckedCreateInput) {
    return this.tx.auditLog.create({ data });
  }
}
