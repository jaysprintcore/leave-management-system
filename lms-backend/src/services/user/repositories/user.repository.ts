import { HttpError } from '../../../common/utils/http-error';
import { buildPagination, buildPaginationMeta } from '../../../common/utils/pagination.util';
import { Prisma, PrismaClient } from '../../../generated/prisma/client';
import { type UserListQuery } from '../schemas/user-list.schema';
import { type UpdateProfileInputTypes } from '../types/user.types';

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

  async createRefreshToken(userId: string, tokenHash: string, expiresAt: Date) {
    return this.prisma.$transaction(async tx => {
      const [activeUser] = await tx.$queryRaw<{ id: string }[]>`
        SELECT "id" FROM "users"
        WHERE "id" = ${userId} AND "is_active" = true AND "deleted_at" IS NULL
        FOR UPDATE
      `;
      if (!activeUser) {
        throw new HttpError(401, 'User account is inactive');
      }

      return tx.refreshToken.create({
        data: { userId, tokenHash, expiresAt },
        select: { id: true },
      });
    });
  }

  async rotateRefreshToken(
    tokenHash: string,
    nextTokenHash: string,
    nextExpiresAt: Date,
    now: Date,
  ) {
    const tokenReference = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      select: { userId: true },
    });
    if (!tokenReference) {
      return null;
    }

    return this.prisma.$transaction(async tx => {
      const [activeUser] = await tx.$queryRaw<{ id: string }[]>`
        SELECT "id" FROM "users"
        WHERE "id" = ${tokenReference.userId}
          AND "is_active" = true AND "deleted_at" IS NULL
        FOR UPDATE
      `;
      if (!activeUser) {
        return null;
      }

      const user = await tx.user.findFirst({
        where: {
          id: tokenReference.userId,
          isActive: true,
          deletedAt: null,
        },
        select: { id: true, role: true },
      });
      if (!user) {
        return null;
      }

      const rotated = await tx.refreshToken.updateMany({
        where: {
          userId: user.id,
          tokenHash,
          revokedAt: null,
          deletedAt: null,
          expiresAt: { gt: now },
        },
        data: { revokedAt: now },
      });
      if (rotated.count !== 1) {
        return null;
      }

      await tx.refreshToken.create({
        data: {
          userId: user.id,
          tokenHash: nextTokenHash,
          expiresAt: nextExpiresAt,
        },
      });

      return user;
    });
  }

  async revokeRefreshToken(tokenHash: string, revokedAt: Date): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null, deletedAt: null },
      data: { revokedAt },
    });
  }

  async createPasswordResetToken(
    email: string,
    tokenHash: string,
    expiresAt: Date,
    requestIp: string | null,
    userAgent: string | null,
  ) {
    return this.prisma.$transaction(async tx => {
      const user = await tx.user.findFirst({
        where: {
          email: { equals: email, mode: 'insensitive' },
          isActive: true,
          deletedAt: null,
        },
        select: { id: true, email: true, fullName: true },
      });

      if (!user) {
        return null;
      }

      await tx.passwordResetToken.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: new Date() },
      });
      await tx.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt,
          requestIp,
          userAgent,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          entityType: 'USER',
          entityId: user.id,
          action: 'PASSWORD_RESET_REQUESTED',
          newValue: { expiresAt: expiresAt.toISOString() },
        },
      });

      return user;
    });
  }

  async findPasswordResetCandidate(tokenHash: string, now: Date) {
    return this.prisma.passwordResetToken.findFirst({
      where: {
        tokenHash,
        usedAt: null,
        expiresAt: { gt: now },
        user: { isActive: true, deletedAt: null },
      },
      select: {
        id: true,
        userId: true,
        user: {
          select: { id: true, passwordHash: true },
        },
      },
    });
  }

  async isPasswordResetTokenValid(tokenHash: string, now: Date): Promise<boolean> {
    const token = await this.prisma.passwordResetToken.findFirst({
      where: {
        tokenHash,
        usedAt: null,
        expiresAt: { gt: now },
        user: { isActive: true, deletedAt: null },
      },
      select: { id: true },
    });

    return token !== null;
  }

  async completePasswordReset(input: {
    tokenId: string;
    userId: string;
    previousPasswordHash: string | null;
    passwordHash: string;
    now: Date;
  }): Promise<void> {
    await this.prisma.$transaction(async tx => {
      const [activeUser] = await tx.$queryRaw<{ id: string }[]>`
        SELECT "id" FROM "users"
        WHERE "id" = ${input.userId} AND "is_active" = true AND "deleted_at" IS NULL
        FOR UPDATE
      `;
      if (!activeUser) {
        throw new HttpError(400, 'Invalid or expired reset link');
      }

      const consumedToken = await tx.passwordResetToken.updateMany({
        where: {
          id: input.tokenId,
          userId: input.userId,
          usedAt: null,
          expiresAt: { gt: input.now },
        },
        data: { usedAt: input.now },
      });
      if (consumedToken.count !== 1) {
        throw new HttpError(400, 'Invalid or expired reset link');
      }

      const updatedUser = await tx.user.updateMany({
        where: {
          id: input.userId,
          isActive: true,
          deletedAt: null,
          passwordHash: input.previousPasswordHash,
        },
        data: {
          passwordHash: input.passwordHash,
          passwordChangedAt: input.now,
        },
      });
      if (updatedUser.count !== 1) {
        throw new HttpError(400, 'Invalid or expired reset link');
      }

      await tx.passwordResetToken.updateMany({
        where: { userId: input.userId, usedAt: null },
        data: { usedAt: input.now },
      });
      await tx.refreshToken.updateMany({
        where: { userId: input.userId, revokedAt: null, deletedAt: null },
        data: { revokedAt: input.now },
      });
      await tx.auditLog.create({
        data: {
          actorId: input.userId,
          entityType: 'USER',
          entityId: input.userId,
          action: 'PASSWORD_RESET_COMPLETED',
          newValue: { passwordChangedAt: input.now.toISOString() },
        },
      });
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
        position: true,
        experienceCategory: true,
        profilePictureKey: true,
        createdAt: true,
      },
    });
  }

  async updateProfile(userId: string, input: UpdateProfileInputTypes) {
    return this.prisma.$transaction(async tx => {
      const current = await tx.user.findFirst({
        where: { id: userId, isActive: true, deletedAt: null },
        select: {
          id: true,
          fullName: true,
          position: true,
          experienceCategory: true,
          email: true,
          role: true,
          profilePictureKey: true,
          createdAt: true,
        },
      });
      if (!current) {
        throw new HttpError(404, 'User not found');
      }

      const oldValue: Record<string, string | null> = {};
      const newValue: Record<string, string | null> = {};
      if (input.fullName !== undefined && input.fullName !== current.fullName) {
        oldValue.fullName = current.fullName;
        newValue.fullName = input.fullName;
      }
      if (input.position !== undefined && input.position !== current.position) {
        oldValue.position = current.position;
        newValue.position = input.position;
      }
      if (
        input.experienceCategory !== undefined &&
        input.experienceCategory !== current.experienceCategory
      ) {
        oldValue.experienceCategory = current.experienceCategory;
        newValue.experienceCategory = input.experienceCategory;
      }

      if (Object.keys(newValue).length === 0) {
        return current;
      }

      const user = await tx.user.update({
        where: { id: userId },
        data: input,
        select: {
          id: true,
          fullName: true,
          email: true,
          role: true,
          position: true,
          experienceCategory: true,
          profilePictureKey: true,
          createdAt: true,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: userId,
          entityType: 'USER',
          entityId: userId,
          action: 'PROFILE_UPDATED',
          oldValue,
          newValue,
        },
      });

      return user;
    });
  }

  async updateProfilePictureKey(userId: string, profilePictureKey: string | null) {
    return this.prisma.$transaction(async tx => {
      const current = await tx.user.findFirst({
        where: { id: userId, isActive: true, deletedAt: null },
        select: { profilePictureKey: true },
      });
      if (!current) {
        throw new HttpError(404, 'User not found');
      }

      const user = await tx.user.update({
        where: { id: userId },
        data: { profilePictureKey },
        select: {
          id: true,
          fullName: true,
          email: true,
          role: true,
          position: true,
          experienceCategory: true,
          profilePictureKey: true,
          createdAt: true,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: userId,
          entityType: 'USER',
          entityId: userId,
          action: profilePictureKey ? 'PROFILE_PICTURE_UPDATED' : 'PROFILE_PICTURE_REMOVED',
          oldValue: { hasProfilePicture: current.profilePictureKey !== null },
          newValue: { hasProfilePicture: profilePictureKey !== null },
        },
      });

      return { user, oldKey: current.profilePictureKey };
    });
  }

  async findPasswordHash(userId: string): Promise<string | null> {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, isActive: true, deletedAt: null },
      select: { passwordHash: true },
    });
    if (!user) {
      throw new HttpError(404, 'User not found');
    }

    return user.passwordHash;
  }

  async changePassword(
    userId: string,
    previousPasswordHash: string,
    passwordHash: string,
    changedAt: Date,
  ): Promise<void> {
    await this.prisma.$transaction(async tx => {
      const [activeUser] = await tx.$queryRaw<{ id: string }[]>`
        SELECT "id" FROM "users"
        WHERE "id" = ${userId} AND "is_active" = true AND "deleted_at" IS NULL
        FOR UPDATE
      `;
      if (!activeUser) {
        throw new HttpError(404, 'User not found');
      }

      const updated = await tx.user.updateMany({
        where: {
          id: userId,
          isActive: true,
          deletedAt: null,
          passwordHash: previousPasswordHash,
        },
        data: { passwordHash, passwordChangedAt: changedAt },
      });
      if (updated.count !== 1) {
        throw new HttpError(409, 'Password changed during this request. Please try again.');
      }

      await tx.passwordResetToken.updateMany({
        where: { userId, usedAt: null },
        data: { usedAt: changedAt },
      });
      await tx.refreshToken.updateMany({
        where: { userId, revokedAt: null, deletedAt: null },
        data: { revokedAt: changedAt },
      });
      await tx.auditLog.create({
        data: {
          actorId: userId,
          entityType: 'USER',
          entityId: userId,
          action: 'PASSWORD_CHANGED',
          newValue: { passwordChangedAt: changedAt.toISOString() },
        },
      });
    });
  }

  async createRegisteredUserWithDefaultBalance(
    data: { email: string; passwordHash: string; fullName: string },
    year: number,
  ) {
    return this.prisma.$transaction(async tx => {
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

      const policy = await tx.leavePolicy.findFirst({
        where: { id: 1, deletedAt: null },
        select: { defaultAnnualQuota: true },
      });
      if (!policy) {
        throw new HttpError(500, 'Default leave settings are not initialized');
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
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: user.id,
          entityType: 'USER',
          entityId: user.id,
          action: 'USER_REGISTERED',
          newValue: {
            fullName: user.fullName,
            email: user.email,
            role: user.role,
          },
        },
      });

      await this.createInitialBalance(
        tx,
        user.id,
        user.id,
        year,
        policy.defaultAnnualQuota.toNumber(),
      );

      return { id: user.id, role: user.role };
    });
  }

  async getLeaveSettings() {
    const policy = await this.prisma.leavePolicy.findFirst({
      where: { id: 1, deletedAt: null },
      select: { defaultAnnualQuota: true },
    });
    if (!policy) {
      throw new HttpError(500, 'Default leave settings are not initialized');
    }

    return { defaultAnnualQuota: policy.defaultAnnualQuota.toNumber() };
  }

  async updateLeaveSettings(defaultAnnualQuota: number, actorId: string) {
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

      const policy = await tx.leavePolicy.findFirst({
        where: { id: 1, deletedAt: null },
        select: { defaultAnnualQuota: true },
      });
      if (!policy) {
        throw new HttpError(500, 'Default leave settings are not initialized');
      }

      const updatedPolicy = await tx.leavePolicy.update({
        where: { id: 1 },
        data: { defaultAnnualQuota },
        select: { defaultAnnualQuota: true },
      });
      await tx.auditLog.create({
        data: {
          actorId,
          entityType: 'LEAVE_POLICY',
          entityId: '1',
          action: 'DEFAULT_QUOTA_UPDATED',
          oldValue: { defaultAnnualQuota: policy.defaultAnnualQuota.toNumber() },
          newValue: {
            defaultAnnualQuota: updatedPolicy.defaultAnnualQuota.toNumber(),
          },
        },
      });

      return { defaultAnnualQuota: updatedPolicy.defaultAnnualQuota.toNumber() };
    });
  }

  async listEmployees(query: UserListQuery) {
    const where: Prisma.UserWhereInput = { deletedAt: null };
    if (query.role !== 'ALL') {
      where.role = query.role;
    }
    if (query.isActive !== undefined) {
      where.isActive = query.isActive;
    }
    if (query.search) {
      where.OR = [
        { fullName: { contains: query.search, mode: 'insensitive' } },
        { email: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const primaryOrderBy: Prisma.UserOrderByWithRelationInput =
      query.sort === 'fullName'
        ? { fullName: query.order }
        : query.sort === 'email'
          ? { email: query.order }
          : query.sort === 'isActive'
            ? { isActive: query.order }
            : { createdAt: query.order };
    const orderBy: Prisma.UserOrderByWithRelationInput[] = [primaryOrderBy, { id: 'asc' }];
    const pagination = buildPagination(query.page, query.limit, orderBy);
    const [employees, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        orderBy: pagination.orderBy,
        skip: pagination.skip,
        take: pagination.take,
        select: {
          id: true,
          fullName: true,
          email: true,
          role: true,
          isActive: true,
          createdAt: true,
          position: true,
          experienceCategory: true,
          profilePictureKey: true,
        },
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      data: employees,
      pagination: buildPaginationMeta(query.page, query.limit, total),
    };
  }

  async getEmployeeDetails(userId: string, year: number) {
    const employee = await this.prisma.user.findFirst({
      where: { id: userId, role: 'USER', deletedAt: null },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
        position: true,
        experienceCategory: true,
        profilePictureKey: true,
      },
    });

    if (!employee) {
      return null;
    }

    const balance = await this.prisma.leaveBalance.findFirst({
      where: { userId, year, deletedAt: null },
      select: {
        year: true,
        quota: true,
        openingBalance: true,
        used: true,
        pending: true,
        closingBalance: true,
      },
    });

    return {
      employee,
      balance: balance
        ? {
            year: balance.year,
            quota: balance.quota.toNumber(),
            openingBalance: balance.openingBalance.toNumber(),
            used: balance.used.toNumber(),
            pending: balance.pending.toNumber(),
            available: balance.closingBalance.toNumber(),
          }
        : null,
    };
  }

  async updateEmployeeStatus(userId: string, actorId: string, isActive: boolean) {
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

      const employee = await tx.user.findFirst({
        where: { id: userId, role: 'USER', deletedAt: null },
        select: { id: true, fullName: true, email: true, isActive: true },
      });
      if (!employee) {
        return null;
      }
      if (employee.id === actorId) {
        throw new HttpError(400, 'You cannot change your own account status');
      }
      if (employee.isActive === isActive) {
        return employee;
      }

      const updatedEmployee = await tx.user.update({
        where: { id: employee.id },
        data: { isActive },
        select: { id: true, fullName: true, email: true, isActive: true },
      });

      if (!isActive) {
        await tx.refreshToken.updateMany({
          where: { userId, revokedAt: null, deletedAt: null },
          data: { revokedAt: new Date() },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId,
          entityType: 'USER',
          entityId: userId,
          action: isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
          oldValue: { isActive: employee.isActive },
          newValue: { isActive: updatedEmployee.isActive },
        },
      });

      return updatedEmployee;
    });
  }

  async createEmployeeWithInitialBalance(
    data: {
      email: string;
      passwordHash: string;
      fullName: string;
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

      const policy = await tx.leavePolicy.findFirst({
        where: { id: 1, deletedAt: null },
        select: { defaultAnnualQuota: true },
      });
      if (!policy) {
        throw new HttpError(500, 'Default leave settings are not initialized');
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
          isActive: true,
          createdAt: true,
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

      const balance = await this.createInitialBalance(
        tx,
        user.id,
        actorId,
        year,
        policy.defaultAnnualQuota.toNumber(),
      );

      return { user, balance };
    });
  }

  private async createInitialBalance(
    tx: Prisma.TransactionClient,
    userId: string,
    actorId: string,
    year: number,
    totalDays: number,
  ) {
    await tx.leaveQuota.create({
      data: { userId, year, totalDays },
    });

    const balance = await tx.leaveBalance.create({
      data: {
        userId,
        year,
        quota: totalDays,
        openingBalance: 0,
        used: 0,
        pending: 0,
        closingBalance: totalDays,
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
        quotaChange: totalDays,
        closingBalanceChange: totalDays,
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
          quota: totalDays,
          openingBalance: 0,
          used: 0,
          pending: 0,
          closingBalance: totalDays,
        } satisfies Prisma.InputJsonObject,
      },
    });

    return balance;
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
          deletedAt: null,
        },
        select: { id: true, fullName: true, email: true, isActive: true },
      });

      if (!user) {
        return null;
      }

      if (user.id === actorId) {
        throw new HttpError(400, 'You cannot delete your own account');
      }

      const pendingRequest = await tx.leaveRequest.findFirst({
        where: { userId, status: 'PENDING', deletedAt: null },
        select: { id: true },
      });

      if (pendingRequest) {
        throw new HttpError(
          409,
          'Resolve the employee pending leave requests before deleting the account',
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
            isActive: user.isActive,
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
