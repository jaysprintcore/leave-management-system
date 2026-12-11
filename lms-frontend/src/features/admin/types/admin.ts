import {
  type ExperienceCategory,
  type UserRole,
} from '@/features/login/types/auth';

export interface EmployeeListQuery {
  page: number;
  limit: number;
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
  position?: string | null;
  experienceCategory?: ExperienceCategory | null;
  profilePictureUrl?: string | null;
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
