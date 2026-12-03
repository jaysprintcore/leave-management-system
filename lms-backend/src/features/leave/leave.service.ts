import { unifiedResponse } from 'uni-response';

import { Prisma, PrismaClient } from '../../generated/prisma/client';
import { HttpError } from '../../utils/http-error';

const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

type LeaveInput = {
  startDate: string;
  endDate: string;
  reason: string;
};

function toUtcDate(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function balanceSnapshot(balance: {
  quota: Prisma.Decimal;
  openingBalance: Prisma.Decimal;
  used: Prisma.Decimal;
  pending: Prisma.Decimal;
  closingBalance: Prisma.Decimal;
}): Prisma.InputJsonObject {
  return {
    quota: balance.quota.toNumber(),
    openingBalance: balance.openingBalance.toNumber(),
    used: balance.used.toNumber(),
    pending: balance.pending.toNumber(),
    closingBalance: balance.closingBalance.toNumber(),
  };
}

function countWorkingDays(startDate: Date, endDate: Date, holidayDates: Set<string>): number {
  let days = 0;

  for (
    let timestamp = startDate.getTime();
    timestamp <= endDate.getTime();
    timestamp += DAY_IN_MILLISECONDS
  ) {
    const date = new Date(timestamp);
    const weekday = date.getUTCDay();
    const isoDate = date.toISOString().slice(0, 10);
    if (weekday !== 0 && weekday !== 6 && !holidayDates.has(isoDate)) {
      days += 1;
    }
  }

  return days;
}

export class LeaveService {
  constructor(private readonly prisma: PrismaClient) {}

  async listRequests(userId: string, role: string) {
    const where =
      role === 'ADMIN'
        ? {
            status: 'PENDING' as const,
            deletedAt: null,
            userId: { not: userId },
          }
        : { userId, deletedAt: null };
    const requests = await this.prisma.leaveRequest.findMany({
      where,
      include: {
        user: { select: { id: true, fullName: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return unifiedResponse(
      true,
      'Leave requests found',
      requests.map(request => ({
        ...request,
        days: request.days.toNumber(),
      })),
    );
  }

  async getBalance(userId: string, year: number) {
    const balance = await this.prisma.leaveBalance.findFirst({
      where: { userId, year, deletedAt: null },
    });

    if (!balance) {
      throw new HttpError(404, `No leave balance exists for ${year}`);
    }

    return unifiedResponse(true, 'Leave balance found', {
      id: balance.id,
      year: balance.year,
      quota: balance.quota.toNumber(),
      openingBalance: balance.openingBalance.toNumber(),
      used: balance.used.toNumber(),
      pending: balance.pending.toNumber(),
      closingBalance: balance.closingBalance.toNumber(),
    });
  }

  async submitRequest(userId: string, input: LeaveInput) {
    const startDate = toUtcDate(input.startDate);
    const endDate = toUtcDate(input.endDate);
    const year = startDate.getUTCFullYear();

    if (year !== endDate.getUTCFullYear()) {
      throw new HttpError(400, 'Leave dates must be within the same year');
    }

    const result = await this.prisma.$transaction(async tx => {
      const [activeUser] = await tx.$queryRaw<{ id: string }[]>`
        SELECT "id" FROM "users"
        WHERE "id" = ${userId} AND "is_active" = true AND "deleted_at" IS NULL
        FOR UPDATE
      `;
      if (!activeUser) {
        throw new HttpError(401, 'User account is inactive');
      }

      const balanceRef = await tx.leaveBalance.findFirst({
        where: { userId, year, deletedAt: null },
        select: { id: true },
      });
      if (!balanceRef) {
        throw new HttpError(404, `No leave balance exists for ${year}`);
      }

      await tx.$queryRaw`
        SELECT "id" FROM "leave_balances"
        WHERE "id" = ${balanceRef.id} AND "deleted_at" IS NULL
        FOR UPDATE
      `;
      const balance = await tx.leaveBalance.findFirst({
        where: { id: balanceRef.id, deletedAt: null },
      });
      if (!balance) {
        throw new HttpError(404, `No leave balance exists for ${year}`);
      }

      const holidays = await tx.holiday.findMany({
        where: {
          deletedAt: null,
          date: { gte: startDate, lte: endDate },
        },
        select: { date: true },
      });
      const holidayDates = new Set(
        holidays.map(holiday => holiday.date.toISOString().slice(0, 10)),
      );
      const days = countWorkingDays(startDate, endDate, holidayDates);
      if (days === 0) {
        throw new HttpError(400, 'The selected dates contain no working days');
      }

      const overlap = await tx.leaveRequest.findFirst({
        where: {
          userId,
          deletedAt: null,
          status: { in: ['PENDING', 'APPROVED'] },
          startDate: { lte: endDate },
          endDate: { gte: startDate },
        },
        select: { id: true },
      });
      if (overlap) {
        throw new HttpError(409, 'Leave dates overlap an existing pending or approved request');
      }

      if (balance.closingBalance.toNumber() < days) {
        throw new HttpError(409, 'Insufficient available leave balance');
      }

      const request = await tx.leaveRequest.create({
        data: {
          userId,
          balanceId: balance.id,
          startDate,
          endDate,
          days,
          reason: input.reason,
        },
        include: {
          user: { select: { id: true, fullName: true, email: true } },
        },
      });

      const nextBalance = await tx.leaveBalance.update({
        where: { id: balance.id },
        data: {
          pending: balance.pending.plus(days),
          closingBalance: balance.closingBalance.minus(days),
        },
      });

      await tx.leaveBalanceTransaction.create({
        data: {
          balanceId: balance.id,
          leaveRequestId: request.id,
          actorId: userId,
          type: 'REQUEST_SUBMITTED',
          pendingChange: days,
          closingBalanceChange: -days,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: userId,
          entityType: 'LEAVE_REQUEST',
          entityId: request.id,
          action: 'REQUEST_SUBMITTED',
          newValue: {
            status: 'PENDING',
            startDate: input.startDate,
            endDate: input.endDate,
            days,
            reason: input.reason,
          },
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: userId,
          entityType: 'LEAVE_BALANCE',
          entityId: balance.id,
          action: 'REQUEST_SUBMITTED',
          oldValue: balanceSnapshot(balance),
          newValue: balanceSnapshot(nextBalance),
        },
      });

      return request;
    });

    return unifiedResponse(true, 'Leave request submitted', {
      ...result,
      days: result.days.toNumber(),
    });
  }

  async cancelRequest(userId: string, requestId: string) {
    const request = await this.prisma.$transaction(async tx => {
      const [activeUser] = await tx.$queryRaw<{ id: string }[]>`
        SELECT "id" FROM "users"
        WHERE "id" = ${userId} AND "is_active" = true AND "deleted_at" IS NULL
        FOR UPDATE
      `;
      if (!activeUser) {
        throw new HttpError(401, 'User account is inactive');
      }

      await tx.$queryRaw`
        SELECT "id" FROM "leave_requests"
        WHERE "id" = ${requestId} AND "deleted_at" IS NULL
        FOR UPDATE
      `;
      const currentRequest = await tx.leaveRequest.findFirst({
        where: { id: requestId, userId, deletedAt: null },
      });
      if (!currentRequest) {
        throw new HttpError(404, 'Leave request not found');
      }
      if (currentRequest.status !== 'PENDING') {
        throw new HttpError(409, 'Only pending leave requests can be cancelled');
      }

      await tx.$queryRaw`
        SELECT "id" FROM "leave_balances"
        WHERE "id" = ${currentRequest.balanceId} AND "deleted_at" IS NULL
        FOR UPDATE
      `;
      const balance = await tx.leaveBalance.findFirst({
        where: { id: currentRequest.balanceId, deletedAt: null },
      });
      if (!balance) {
        throw new HttpError(404, 'Leave balance not found');
      }

      const days = currentRequest.days.toNumber();
      const updatedRequest = await tx.leaveRequest.update({
        where: { id: currentRequest.id },
        data: { status: 'CANCELLED' },
        include: {
          user: { select: { id: true, fullName: true, email: true } },
        },
      });
      const nextBalance = await tx.leaveBalance.update({
        where: { id: balance.id },
        data: {
          pending: balance.pending.minus(days),
          closingBalance: balance.closingBalance.plus(days),
        },
      });

      await tx.leaveBalanceTransaction.create({
        data: {
          balanceId: balance.id,
          leaveRequestId: currentRequest.id,
          actorId: userId,
          type: 'REQUEST_CANCELLED',
          pendingChange: -days,
          closingBalanceChange: days,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: userId,
          entityType: 'LEAVE_REQUEST',
          entityId: currentRequest.id,
          action: 'REQUEST_CANCELLED',
          oldValue: { status: 'PENDING' },
          newValue: { status: 'CANCELLED' },
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: userId,
          entityType: 'LEAVE_BALANCE',
          entityId: balance.id,
          action: 'REQUEST_CANCELLED',
          oldValue: balanceSnapshot(balance),
          newValue: balanceSnapshot(nextBalance),
        },
      });

      return updatedRequest;
    });

    return unifiedResponse(true, 'Leave request cancelled', {
      ...request,
      days: request.days.toNumber(),
    });
  }

  async approveRequest(actorId: string, requestId: string) {
    return this.updatePendingRequest(actorId, requestId, 'APPROVED');
  }

  async rejectRequest(actorId: string, requestId: string, reason: string) {
    return this.updatePendingRequest(actorId, requestId, 'REJECTED', reason);
  }

  private async updatePendingRequest(
    actorId: string,
    requestId: string,
    status: 'APPROVED' | 'REJECTED',
    rejectionReason?: string,
  ) {
    if (status === 'REJECTED' && !rejectionReason?.trim()) {
      throw new HttpError(400, 'A rejection reason is required');
    }

    const request = await this.prisma.$transaction(async tx => {
      const [activeAdmin] = await tx.$queryRaw<{ id: string }[]>`
        SELECT "id" FROM "users"
        WHERE "id" = ${actorId} AND "role" = 'ADMIN'
          AND "is_active" = true AND "deleted_at" IS NULL
        FOR UPDATE
      `;
      if (!activeAdmin) {
        throw new HttpError(403, 'Administrator access is required');
      }

      await tx.$queryRaw`
        SELECT "id" FROM "leave_requests"
        WHERE "id" = ${requestId} AND "deleted_at" IS NULL
        FOR UPDATE
      `;
      const currentRequest = await tx.leaveRequest.findFirst({
        where: { id: requestId, deletedAt: null },
      });
      if (!currentRequest) {
        throw new HttpError(404, 'Leave request not found');
      }
      if (currentRequest.userId === actorId) {
        throw new HttpError(403, 'Administrators cannot decide their own leave requests');
      }
      if (currentRequest.status !== 'PENDING') {
        throw new HttpError(409, 'Only pending leave requests can be decided');
      }

      await tx.$queryRaw`
        SELECT "id" FROM "leave_balances"
        WHERE "id" = ${currentRequest.balanceId} AND "deleted_at" IS NULL
        FOR UPDATE
      `;
      const balance = await tx.leaveBalance.findFirst({
        where: { id: currentRequest.balanceId, deletedAt: null },
      });
      if (!balance) {
        throw new HttpError(404, 'Leave balance not found');
      }

      const days = currentRequest.days.toNumber();
      const updatedRequest = await tx.leaveRequest.update({
        where: { id: currentRequest.id },
        data:
          status === 'REJECTED' ? { status, rejectionReason } : { status, rejectionReason: null },
        include: {
          user: { select: { id: true, fullName: true, email: true } },
        },
      });
      const nextBalance = await tx.leaveBalance.update({
        where: { id: balance.id },
        data:
          status === 'APPROVED'
            ? {
                pending: balance.pending.minus(days),
                used: balance.used.plus(days),
              }
            : {
                pending: balance.pending.minus(days),
                closingBalance: balance.closingBalance.plus(days),
              },
      });

      const approved = status === 'APPROVED';
      await tx.leaveBalanceTransaction.create({
        data: {
          balanceId: balance.id,
          leaveRequestId: currentRequest.id,
          actorId,
          type: approved ? 'REQUEST_APPROVED' : 'REQUEST_REJECTED',
          usedChange: approved ? days : 0,
          pendingChange: -days,
          closingBalanceChange: approved ? 0 : days,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId,
          entityType: 'LEAVE_REQUEST',
          entityId: currentRequest.id,
          action: approved ? 'REQUEST_APPROVED' : 'REQUEST_REJECTED',
          oldValue: { status: 'PENDING' },
          newValue: approved ? { status: 'APPROVED' } : { status: 'REJECTED', rejectionReason },
        },
      });
      await tx.auditLog.create({
        data: {
          actorId,
          entityType: 'LEAVE_BALANCE',
          entityId: balance.id,
          action: approved ? 'REQUEST_APPROVED' : 'REQUEST_REJECTED',
          oldValue: balanceSnapshot(balance),
          newValue: balanceSnapshot(nextBalance),
        },
      });

      return updatedRequest;
    });

    return unifiedResponse(
      true,
      status === 'APPROVED' ? 'Leave request approved' : 'Leave request rejected',
      { ...request, days: request.days.toNumber() },
    );
  }
}
