import bcrypt from 'bcrypt';
import { createHash, randomBytes, randomUUID } from 'crypto';
import { extname } from 'path';
import { unifiedResponse } from 'uni-response';

import { env } from '../../../common/config/env-config';
import { BCRYPT_SALT_ROUNDS } from '../../../common/constants/config.constants';
import { ERROR, SUCCESS } from '../../../common/constants/messages';
import { logger } from '../../../common/middleware/pino-logger';
import { generateToken } from '../../../common/utils/generate-token.util';
import { HttpError } from '../../../common/utils/http-error';
import { UserRepository } from '../repositories/user.repository';
import { type UserListQuery } from '../schemas/user-list.schema';
import { type StorageService } from '../storage/storage.types';
import {
  type CreateEmployeeInputTypes,
  type LoginInputTypes,
  type RefreshTokenInputTypes,
  type RegisterInputTypes,
  type UpdateProfileInputTypes,
} from '../types/user.types';
import { PasswordResetMailService } from './password-reset-mail.service';

export class UserService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly passwordResetMailService: PasswordResetMailService,
    private readonly storageService: StorageService,
  ) {}

  async heartbeat() {
    return unifiedResponse(true, 'Ok, From user');
  }

  async login(loginInputObj: LoginInputTypes) {
    const { email, password } = loginInputObj;
    const user = await this.userRepository.findUserByEmail(email);

    if (!user) {
      return unifiedResponse(false, ERROR.USER_NOT_FOUND);
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash || '');
    if (!isPasswordValid) {
      return unifiedResponse(false, 'Invalid credentials');
    }
    if (!user.isActive) {
      throw new HttpError(403, 'Your account is inactive. Please contact your administrator.');
    }

    const tokens = await this.createSessionTokens(user.id, user.role);
    return unifiedResponse(true, SUCCESS.LOGIN_SUCCESSFUL, tokens);
  }

  async register(registerInputObj: RegisterInputTypes) {
    const { email, password, firstName } = registerInputObj;

    const existingUser = await this.userRepository.findUserByEmail(email);
    if (existingUser) {
      return unifiedResponse(false, ERROR.USER_EXISTS_WITH_EMAIL);
    }

    const hashedPassword = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
    const newUser = await this.userRepository.createRegisteredUserWithDefaultBalance(
      { email, passwordHash: hashedPassword, fullName: firstName },
      new Date().getUTCFullYear(),
    );

    const tokens = await this.createSessionTokens(newUser.id, newUser.role);
    return unifiedResponse(true, SUCCESS.REGISTRATION_SUCCESSFUL, tokens);
  }

  async refreshSession(input: RefreshTokenInputTypes) {
    const now = new Date();
    const refreshToken = randomBytes(32).toString('hex');
    const expiresAt = this.getRefreshTokenExpiry(now);
    const user = await this.userRepository.rotateRefreshToken(
      createHash('sha256').update(input.refreshToken).digest('hex'),
      createHash('sha256').update(refreshToken).digest('hex'),
      expiresAt,
      now,
    );
    if (!user) {
      throw new HttpError(401, 'Refresh token is invalid or expired. Please sign in again.');
    }

    return unifiedResponse(true, 'Session refreshed', {
      token: generateToken(user.id, user.role),
      refreshToken,
      refreshTokenExpiresAt: expiresAt.toISOString(),
    });
  }

  async logout(input: RefreshTokenInputTypes) {
    await this.userRepository.revokeRefreshToken(
      createHash('sha256').update(input.refreshToken).digest('hex'),
      new Date(),
    );
    return unifiedResponse(true, 'Signed out');
  }

  async requestPasswordReset(
    email: string,
    request: { ip: string | null; userAgent: string | null },
  ): Promise<void> {
    const rawToken = randomBytes(32).toString('hex');
    const tokenHash = createHash('sha256').update(rawToken).digest('hex');
    const now = new Date();
    const expiresAt = new Date(now.getTime() + env.PASSWORD_RESET_TOKEN_TTL_MINUTES * 60 * 1000);
    const user = await this.userRepository.createPasswordResetToken(
      email,
      tokenHash,
      expiresAt,
      request.ip,
      request.userAgent,
    );

    if (!user) {
      return;
    }

    const frontendUrl = new URL('/reset-password', env.FRONTEND_URL ?? 'http://localhost:5173');
    frontendUrl.searchParams.set('token', rawToken);

    await this.passwordResetMailService.sendPasswordResetEmail({
      email: user.email,
      fullName: user.fullName,
      resetLink: frontendUrl.toString(),
      expiresInMinutes: env.PASSWORD_RESET_TOKEN_TTL_MINUTES,
    });
  }

  async validatePasswordResetToken(token: string) {
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const valid = await this.userRepository.isPasswordResetTokenValid(tokenHash, new Date());
    return unifiedResponse(true, 'Reset link validation complete', { valid });
  }

  async resetPassword(token: string, password: string) {
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const now = new Date();
    const candidate = await this.userRepository.findPasswordResetCandidate(tokenHash, now);
    if (!candidate) {
      throw new HttpError(400, 'Invalid or expired reset link');
    }

    if (
      candidate.user.passwordHash &&
      (await bcrypt.compare(password, candidate.user.passwordHash))
    ) {
      throw new HttpError(400, 'New password must differ from your current password');
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
    await this.userRepository.completePasswordReset({
      tokenId: candidate.id,
      userId: candidate.userId,
      previousPasswordHash: candidate.user.passwordHash,
      passwordHash,
      now,
    });

    return unifiedResponse(true, 'Password changed');
  }

  async getProfile(userId: string) {
    const user = await this.userRepository.findUserById(userId);
    if (!user) {
      return unifiedResponse(false, ERROR.USER_NOT_FOUND);
    }
    return unifiedResponse(true, SUCCESS.USER_FOUND, this.toPublicProfile(user));
  }

  async updateProfile(userId: string, input: UpdateProfileInputTypes) {
    const user = await this.userRepository.updateProfile(userId, input);
    return unifiedResponse(true, 'Profile updated', this.toPublicProfile(user));
  }

  async updateProfilePicture(
    userId: string,
    file: { buffer: Buffer; mimetype: string; originalname: string },
  ) {
    const extension = extname(file.originalname).toLowerCase();
    const key = `profile-pictures/${userId}/${randomUUID()}${extension}`;
    await this.storageService.save({
      key,
      buffer: file.buffer,
      contentType: file.mimetype,
    });

    let updated: Awaited<ReturnType<UserRepository['updateProfilePictureKey']>>;
    try {
      // Save the new object first, then point the user row at it. If the
      // database update fails, remove the unreferenced object as compensation.
      updated = await this.userRepository.updateProfilePictureKey(userId, key);
    } catch (error) {
      try {
        await this.storageService.delete(key);
      } catch (cleanupError) {
        logger.error({ err: cleanupError }, 'Failed to clean up an unreferenced profile picture');
      }
      throw error;
    }

    if (updated.oldKey) {
      // The new key is committed, so the old image can now be cleaned up.
      try {
        await this.storageService.delete(updated.oldKey);
      } catch (error) {
        logger.error({ err: error }, 'Failed to delete the replaced profile picture');
      }
    }

    return unifiedResponse(true, 'Profile picture updated', this.toPublicProfile(updated.user));
  }

  async removeProfilePicture(userId: string) {
    const updated = await this.userRepository.updateProfilePictureKey(userId, null);
    if (updated.oldKey) {
      try {
        await this.storageService.delete(updated.oldKey);
      } catch (error) {
        logger.error({ err: error }, 'Failed to delete the removed profile picture');
      }
    }

    return unifiedResponse(true, 'Profile picture removed', this.toPublicProfile(updated.user));
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    const previousPasswordHash = await this.userRepository.findPasswordHash(userId);
    if (!previousPasswordHash || !(await bcrypt.compare(currentPassword, previousPasswordHash))) {
      throw new HttpError(400, 'Current password is incorrect');
    }
    if (await bcrypt.compare(newPassword, previousPasswordHash)) {
      throw new HttpError(400, 'New password must differ from your current password');
    }

    const passwordHash = await bcrypt.hash(newPassword, BCRYPT_SALT_ROUNDS);
    await this.userRepository.changePassword(
      userId,
      previousPasswordHash,
      passwordHash,
      new Date(),
    );

    return unifiedResponse(true, 'Password changed. Please sign in again.');
  }

  async listEmployees(query: UserListQuery) {
    const employees = await this.userRepository.listEmployees(query);
    return {
      ...unifiedResponse(
        true,
        'Employees found',
        employees.data.map(employee => this.toPublicProfile(employee)),
      ),
      pagination: employees.pagination,
    };
  }

  async getEmployeeDetails(userId: string) {
    const employee = await this.userRepository.getEmployeeDetails(
      userId,
      new Date().getUTCFullYear(),
    );
    if (!employee) {
      throw new HttpError(404, 'Employee not found');
    }

    return unifiedResponse(true, 'Employee found', {
      ...employee,
      employee: this.toPublicProfile(employee.employee),
    });
  }

  async updateEmployeeStatus(userId: string, isActive: boolean, actorId: string) {
    const employee = await this.userRepository.updateEmployeeStatus(userId, actorId, isActive);
    if (!employee) {
      throw new HttpError(404, 'Employee not found');
    }

    return unifiedResponse(
      true,
      isActive ? 'Employee activated' : 'Employee deactivated',
      employee,
    );
  }

  async getLeaveSettings() {
    const settings = await this.userRepository.getLeaveSettings();
    return unifiedResponse(true, 'Leave settings found', settings);
  }

  async updateLeaveSettings(defaultAnnualQuota: number, actorId: string) {
    const settings = await this.userRepository.updateLeaveSettings(defaultAnnualQuota, actorId);
    return unifiedResponse(true, 'Default account quota updated', settings);
  }

  async createEmployee(input: CreateEmployeeInputTypes, actorId: string) {
    const passwordHash = await bcrypt.hash(input.password, BCRYPT_SALT_ROUNDS);
    const year = new Date().getUTCFullYear();
    const { user, balance } = await this.userRepository.createEmployeeWithInitialBalance(
      {
        email: input.email,
        passwordHash,
        fullName: input.fullName,
      },
      actorId,
      year,
    );

    return unifiedResponse(true, 'Employee created', {
      user,
      balance: {
        id: balance.id,
        year: balance.year,
        quota: balance.quota.toNumber(),
        openingBalance: balance.openingBalance.toNumber(),
        used: balance.used.toNumber(),
        pending: balance.pending.toNumber(),
        closingBalance: balance.closingBalance.toNumber(),
      },
    });
  }

  async deleteEmployee(userId: string, actorId: string) {
    const employee = await this.userRepository.softDeleteEmployee(userId, actorId);
    if (!employee) {
      throw new HttpError(404, 'Employee not found');
    }

    return unifiedResponse(true, 'Employee soft-deleted', employee);
  }

  private toPublicProfile<
    T extends {
      profilePictureKey: string | null;
    },
  >(user: T) {
    const { profilePictureKey, ...publicUser } = user;
    return {
      ...publicUser,
      profilePictureUrl: profilePictureKey
        ? this.storageService.getPublicUrl(profilePictureKey)
        : null,
    };
  }

  private async createSessionTokens(userId: string, role: string) {
    const refreshToken = randomBytes(32).toString('hex');
    const expiresAt = this.getRefreshTokenExpiry(new Date());
    await this.userRepository.createRefreshToken(
      userId,
      createHash('sha256').update(refreshToken).digest('hex'),
      expiresAt,
    );

    return {
      token: generateToken(userId, role),
      refreshToken,
      refreshTokenExpiresAt: expiresAt.toISOString(),
    };
  }

  private getRefreshTokenExpiry(from: Date): Date {
    const ttlInMilliseconds = env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000;
    return new Date(from.getTime() + ttlInMilliseconds);
  }
}
