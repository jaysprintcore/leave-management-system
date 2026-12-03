import { api } from '@/lib/api';
import { requireApiData } from '@/lib/api-response';
import { type ApiResponse } from '@/types/api';

import {
  type CreateEmployeeInput,
  type CreateEmployeeResponse,
  type Employee,
  type LeaveSettings,
  type SoftDeletedEmployee,
  type UpdateLeaveSettingsInput,
} from '../types/admin';

export async function getEmployees(): Promise<Employee[]> {
  const { data: response } =
    await api.get<ApiResponse<Employee[]>>('/users/admin/users');
  return requireApiData(response, 'Unable to load employees.');
}

export async function createEmployee(
  input: CreateEmployeeInput
): Promise<CreateEmployeeResponse> {
  const { data: response } = await api.post<
    ApiResponse<CreateEmployeeResponse>
  >('/users/admin/users', input);
  return requireApiData(response, 'Unable to create employee.');
}

export async function getLeaveSettings(): Promise<LeaveSettings> {
  const { data: response } = await api.get<ApiResponse<LeaveSettings>>(
    '/users/admin/leave-settings'
  );
  return requireApiData(response, 'Unable to load leave settings.');
}

export async function updateLeaveSettings(
  input: UpdateLeaveSettingsInput
): Promise<LeaveSettings> {
  const { data: response } = await api.put<ApiResponse<LeaveSettings>>(
    '/users/admin/leave-settings',
    input
  );
  return requireApiData(response, 'Unable to update leave settings.');
}

export async function deleteEmployee(id: string): Promise<SoftDeletedEmployee> {
  const { data: response } = await api.delete<ApiResponse<SoftDeletedEmployee>>(
    `/users/${id}`
  );
  return requireApiData(response, 'Unable to delete employee.');
}
