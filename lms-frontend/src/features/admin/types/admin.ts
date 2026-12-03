import { type UserRole } from '@/features/login/types/auth';

export interface Employee {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface CreateEmployeeInput {
  fullName: string;
  email: string;
  password: string;
  totalDays: number;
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
