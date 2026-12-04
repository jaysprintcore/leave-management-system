import bcrypt from 'bcrypt';
import { unifiedResponse } from 'uni-response';

import { BCRYPT_SALT_ROUNDS } from '../../../constants/config.constants';
import { ERROR, SUCCESS } from '../../../constants/messages';
import { generateToken } from '../../../utils/generate-token.util';
import { HttpError } from '../../../utils/http-error';
import { UserRepository } from '../repositories/user.repository';
import { type UserListQuery } from '../schemas/user-list.schema';
import { CreateEmployeeInputTypes, LoginInputTypes, RegisterInputTypes } from '../types/user.types';

export class UserService {
  constructor(private readonly userRepository: UserRepository) {}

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
