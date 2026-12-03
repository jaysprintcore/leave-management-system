import { Prisma, PrismaClient } from '../../../generated/prisma/client';
import { HttpError } from '../../../utils/http-error';

export class UserRepository {
  private prisma: PrismaClient;

  constructor(prismaClient: PrismaClient) {
    this.prisma = prismaClient;
  }

  async findUserByEmail(email: string) {
    return this.prisma.user.findFirst({
      where: {
        email: { equals: email, mode: 'insensitive' },
        deletedAt: null,
      },
      select: {
        id: true,
        passwordHash: true,
        role: true,
        isActive: true,
      },
    });
  }

  async findUserById(userId: string) {
    return this.prisma.user.findFirst({
      where: { id: userId, isActive: true, deletedAt: null },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
      },
    });
  }

  async createUser(data: { email: string; passwordHash: string; fullName: string }) {
    return this.prisma.user.create({
      data,
      select: {
        id: true,
        role: true,
      },
    });
  }

  async listEmployees() {
    return this.prisma.user.findMany({
      where: { role: 'USER', isActive: true, deletedAt: null },
      orderBy: { fullName: 'asc' },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        createdAt: true,
      },
    });
  }

  async createEmployeeWithInitialBalance(
    data: {
      email: string;
      passwordHash: string;
      fullName: string;
      totalDays: number;
    },
    actorId: string,
    year: number,
  ) {
    return this.prisma.$transaction(async tx => {
      const admin = await tx.user.findFirst({
        where: {
          id: actorId,
          role: 'ADMIN',
          isActive: true,
          deletedAt: null,
        },
        select: { id: true },
      });
      if (!admin) {
        throw new HttpError(403, 'Administrator access is required');
      }

      const existingUser = await tx.user.findFirst({
        where: {
          email: { equals: data.email, mode: 'insensitive' },
          deletedAt: null,
        },
        select: { id: true },
      });

      if (existingUser) {
        throw new HttpError(409, 'An active user already uses this email address');
      }

      const user = await tx.user.create({
        data: {
          email: data.email,
          passwordHash: data.passwordHash,
          fullName: data.fullName,
          role: 'USER',
        },
        select: {
          id: true,
          fullName: true,
          email: true,
          role: true,
          createdAt: true,
        },
      });

      await tx.leaveQuota.create({
        data: {
          userId: user.id,
          year,
          totalDays: data.totalDays,
        },
      });

      const balance = await tx.leaveBalance.create({
        data: {
          userId: user.id,
          year,
          quota: data.totalDays,
          openingBalance: 0,
          used: 0,
          pending: 0,
          closingBalance: data.totalDays,
        },
        select: {
          id: true,
          year: true,
          quota: true,
          openingBalance: true,
          used: true,
          pending: true,
          closingBalance: true,
        },
      });

      await tx.leaveBalanceTransaction.create({
        data: {
          balanceId: balance.id,
          actorId,
          type: 'QUOTA_ADJUSTED',
          quotaChange: data.totalDays,
          closingBalanceChange: data.totalDays,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          entityType: 'USER',
          entityId: user.id,
          action: 'USER_CREATED',
          newValue: {
            fullName: user.fullName,
            email: user.email,
            role: user.role,
          },
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          entityType: 'LEAVE_BALANCE',
          entityId: balance.id,
          action: 'BALANCE_INITIALIZED',
          newValue: {
            year,
            quota: data.totalDays,
            openingBalance: 0,
            used: 0,
            pending: 0,
            closingBalance: data.totalDays,
          } satisfies Prisma.InputJsonObject,
        },
      });

      return { user, balance };
    });
  }

  async softDeleteEmployee(userId: string, actorId: string) {
    return this.prisma.$transaction(async tx => {
      const admin = await tx.user.findFirst({
        where: {
          id: actorId,
          role: 'ADMIN',
          isActive: true,
          deletedAt: null,
        },
        select: { id: true },
      });
      if (!admin) {
        throw new HttpError(403, 'Administrator access is required');
      }

      await tx.$queryRaw`
        SELECT "id" FROM "users"
        WHERE "id" = ${userId} AND "deleted_at" IS NULL
        FOR UPDATE
      `;

      const user = await tx.user.findFirst({
        where: {
          id: userId,
          role: 'USER',
          isActive: true,
          deletedAt: null,
        },
        select: { id: true, fullName: true, email: true },
      });

      if (!user) {
        return null;
      }

      if (user.id === actorId) {
        throw new HttpError(400, 'You cannot deactivate your own account');
      }

      const pendingRequest = await tx.leaveRequest.findFirst({
        where: { userId, status: 'PENDING', deletedAt: null },
        select: { id: true },
      });

      if (pendingRequest) {
        throw new HttpError(
          409,
          'Resolve the employee pending leave requests before deactivating the account',
        );
      }

      const deletedAt = new Date();
      await tx.user.update({
        where: { id: userId },
        data: { isActive: false, deletedAt },
      });
      await tx.refreshToken.updateMany({
        where: { userId, revokedAt: null, deletedAt: null },
        data: { revokedAt: deletedAt },
      });
      await tx.auditLog.create({
        data: {
          actorId,
          entityType: 'USER',
          entityId: userId,
          action: 'USER_DEACTIVATED',
          oldValue: {
            fullName: user.fullName,
            email: user.email,
            isActive: true,
          },
          newValue: {
            fullName: user.fullName,
            email: user.email,
            isActive: false,
            deletedAt: deletedAt.toISOString(),
          },
        },
      });

      return { id: user.id, fullName: user.fullName, email: user.email };
    });
  }
}
