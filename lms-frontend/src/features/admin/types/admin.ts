import { type UserRole } from '@/features/login/types/auth';
import { type PaginationParams } from '@/types/api';

export type EmployeeListSort = 'fullName' | 'email' | 'createdAt' | 'isActive';

export interface EmployeeListQuery extends PaginationParams {
  sort: EmployeeListSort;
  search?: string;
  isActive?: boolean;
  role: UserRole | 'ALL';
}

export interface Employee {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
}

export interface EmployeeDetails {
  employee: Employee;
  balance: {
    year: number;
    quota: number;
    openingBalance: number;
    used: number;
    pending: number;
    available: number;
  } | null;
}

export interface UpdateEmployeeStatusInput {
  id: string;
  isActive: boolean;
}

export type EmployeeStatusUpdate = Pick<
  Employee,
  'id' | 'fullName' | 'email' | 'isActive'
>;

export interface CreateEmployeeInput {
  fullName: string;
  email: string;
  password: string;
}

export interface CreateEmployeeResponse {
  user: Employee;
  balance: {
    id: string;
    year: number;
    quota: number;
    openingBalance: number;
    used: number;
    pending: number;
    closingBalance: number;
  };
}

export interface LeaveSettings {
  defaultAnnualQuota: number;
}

export type UpdateLeaveSettingsInput = LeaveSettings;

export type SoftDeletedEmployee = Pick<Employee, 'id' | 'fullName' | 'email'>;
