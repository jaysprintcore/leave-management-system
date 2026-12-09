import { unifiedResponse } from 'uni-response';

import { Prisma, PrismaClient } from '../../generated/prisma/client';
import { HttpError } from '../../utils/http-error';
import { buildPagination, buildPaginationMeta } from '../../utils/pagination.util';
import { type LeaveListQuery } from './leave-list.schema';
import { calculateWorkingDays, type LeavePreviewDayType } from './working-days';

export type LeaveInput = {
  startDate: string;
  endDate: string;
  reason: string;
  dayType?: LeavePreviewDayType;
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

export class LeaveService {
  constructor(private readonly prisma: PrismaClient) {}

  async listRequests(userId: string, role: string, query: LeaveListQuery) {
    if (role !== 'ADMIN' && query.employeeId) {
      throw new HttpError(403, 'Only administrators can filter requests by employee');
    }
    if (role === 'ADMIN' && query.employeeId === userId) {
      throw new HttpError(400, 'Administrators cannot filter approvals to their own requests');
    }

    const where: Prisma.LeaveRequestWhereInput = { deletedAt: null };
    if (role === 'ADMIN') {
      where.userId = query.employeeId ? query.employeeId : { not: userId };
      const status = query.status ?? 'PENDING';
      if (status !== 'ALL') {
        where.status = status;
      }
    } else {
      where.userId = userId;
      if (query.status && query.status !== 'ALL') {
        where.status = query.status;
      }
    }

    const dateFilters: Prisma.LeaveRequestWhereInput[] = [];
    if (query.year !== undefined) {
      dateFilters.push({
        startDate: { lte: toUtcDate(`${query.year}-12-31`) },
        endDate: { gte: toUtcDate(`${query.year}-01-01`) },
      });
    }
    if (query.startDate) {
      dateFilters.push({ endDate: { gte: toUtcDate(query.startDate) } });
    }
    if (query.endDate) {
      dateFilters.push({ startDate: { lte: toUtcDate(query.endDate) } });
    }
    if (dateFilters.length > 0) {
      where.AND = dateFilters;
    }

    const primaryOrderBy: Prisma.LeaveRequestOrderByWithRelationInput =
      query.sort === 'createdAt'
        ? { createdAt: query.order }
        : query.sort === 'startDate'
          ? { startDate: query.order }
          : query.sort === 'endDate'
            ? { endDate: query.order }
            : query.sort === 'status'
              ? { status: query.order }
              : { days: query.order };
    const orderBy: Prisma.LeaveRequestOrderByWithRelationInput[] = [primaryOrderBy, { id: 'asc' }];
    const pagination = buildPagination(query.page, query.limit, orderBy);
    const [requests, total] = await Promise.all([
      this.prisma.leaveRequest.findMany({
        where,
        include: {
          user: { select: { id: true, fullName: true, email: true } },
        },
        orderBy: pagination.orderBy,
        skip: pagination.skip,
        take: pagination.take,
      }),
      this.prisma.leaveRequest.count({ where }),
    ]);

    const response = unifiedResponse(
      true,
      'Leave requests found',
      requests.map(request => ({
        ...request,
        days: request.days.toNumber(),
      })),
    );

    return {
      ...response,
      pagination: buildPaginationMeta(query.page, query.limit, total),
    };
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

  async previewRequest(input: {
    startDate: string;
    endDate: string;
    dayType: LeavePreviewDayType;
  }) {
    const holidays = await this.prisma.holiday.findMany({
      where: {
        isActive: true,
        deletedAt: null,
        date: { gte: toUtcDate(input.startDate), lte: toUtcDate(input.endDate) },
      },
      select: { date: true, name: true },
    });
    const holidayNames = new Map(
      holidays.map(holiday => [holiday.date.toISOString().slice(0, 10), holiday.name]),
    );

    return unifiedResponse(
      true,
      'Leave dates previewed',
      calculateWorkingDays(input.startDate, input.endDate, holidayNames, input.dayType),
    );
  }

  async submitRequest(userId: string, input: LeaveInput) {
    const startDate = toUtcDate(input.startDate);
    const endDate = toUtcDate(input.endDate);
    const dayType = input.dayType ?? 'FULL';
    const year = startDate.getUTCFullYear();

    if (year !== endDate.getUTCFullYear()) {
      throw new HttpError(400, 'Leave dates must be within the same year');
    }
    if (dayType !== 'FULL' && startDate.getTime() !== endDate.getTime()) {
      throw new HttpError(400, 'Half-day leave must be for a single date');
    }

    // Keep validation, request creation, balance changes, and history writes
    // atomic so concurrent submissions cannot spend the same available days.
    const result = await this.prisma.$transaction(async tx => {
      // Lock the active account and its yearly balance while checking capacity.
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
          isActive: true,
          deletedAt: null,
          date: { gte: startDate, lte: endDate },
        },
        select: { date: true, name: true },
      });
      const holidayNames = new Map(
        holidays.map(holiday => [holiday.date.toISOString().slice(0, 10), holiday.name]),
      );
      const { workingDays } = calculateWorkingDays(
        input.startDate,
        input.endDate,
        holidayNames,
        dayType,
      );
      if (workingDays === 0) {
        throw new HttpError(400, 'The selected dates contain no working days');
      }
      const days = new Prisma.Decimal(workingDays);

      // Only pending/approved requests reserve days; half-day requests may
      // share a date only when they use opposite halves.
      const overlappingRequests = await tx.leaveRequest.findMany({
        where: {
          userId,
          deletedAt: null,
          status: { in: ['PENDING', 'APPROVED'] },
          startDate: { lte: endDate },
          endDate: { gte: startDate },
        },
        select: { dayType: true },
      });
      const overlap = overlappingRequests.some(request => {
        if (dayType === 'FULL' || request.dayType === 'FULL') {
          return true;
        }
        return request.dayType === dayType;
      });
      if (overlap) {
        throw new HttpError(409, 'Leave dates overlap an existing pending or approved request');
      }

      if (balance.closingBalance.lessThan(days)) {
        throw new HttpError(409, 'Insufficient available leave balance');
      }

      const request = await tx.leaveRequest.create({
        data: {
          userId,
          balanceId: balance.id,
          startDate,
          endDate,
          dayType,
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
          closingBalanceChange: days.negated(),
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
            dayType,
            days: days.toNumber(),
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

      const days = currentRequest.days;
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
          pendingChange: days.negated(),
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

      const days = currentRequest.days;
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
          usedChange: approved ? days : new Prisma.Decimal(0),
          pendingChange: days.negated(),
          closingBalanceChange: approved ? new Prisma.Decimal(0) : days,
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
