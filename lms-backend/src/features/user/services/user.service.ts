import bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'crypto';
import { unifiedResponse } from 'uni-response';

import { env } from '../../../config/env-config';
import { BCRYPT_SALT_ROUNDS } from '../../../constants/config.constants';
import { ERROR, SUCCESS } from '../../../constants/messages';
import { generateToken } from '../../../utils/generate-token.util';
import { HttpError } from '../../../utils/http-error';
import { UserRepository } from '../repositories/user.repository';
import { type UserListQuery } from '../schemas/user-list.schema';
import { CreateEmployeeInputTypes, LoginInputTypes, RegisterInputTypes } from '../types/user.types';
import { PasswordResetMailService } from './password-reset-mail.service';

export class UserService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly passwordResetMailService: PasswordResetMailService,
  ) {}

  async heartbeat() {
    return unifiedResponse(true, 'Ok, From user');
  }

  async login(loginInputObj: LoginInputTypes) {
    const { email, password } = loginInputObj;
    const user = await this.userRepository.findUserByEmail(email);

    if (!user || !user.isActive) {
      return unifiedResponse(false, ERROR.USER_NOT_FOUND);
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash || '');
    if (!isPasswordValid) {
      return unifiedResponse(false, 'Invalid credentials');
    }

    const token = generateToken(user.id, user.role);
    return unifiedResponse(true, SUCCESS.LOGIN_SUCCESSFUL, { token });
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

    const token = generateToken(newUser.id, newUser.role);
    return unifiedResponse(true, SUCCESS.REGISTRATION_SUCCESSFUL, { token });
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
    return unifiedResponse(true, SUCCESS.USER_FOUND, user);
  }

  async listEmployees(query: UserListQuery) {
    const employees = await this.userRepository.listEmployees(query);
    return {
      ...unifiedResponse(true, 'Employees found', employees.data),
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

    return unifiedResponse(true, 'Employee found', employee);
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
}
