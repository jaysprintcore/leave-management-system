import { api } from '@/lib/api';
import { requireApiData } from '@/lib/api-response';
import {
  type ApiResponse,
  type PaginatedApiResponse,
  type PaginatedResult,
} from '@/types/api';

import {
  type CreateEmployeeInput,
  type CreateEmployeeResponse,
  type Employee,
  type EmployeeDetails,
  type EmployeeListQuery,
  type LeaveSettings,
  type SoftDeletedEmployee,
  type UpdateEmployeeStatusInput,
  type EmployeeStatusUpdate,
  type UpdateLeaveSettingsInput,
} from '../types/admin';

export async function getEmployees(
  query: EmployeeListQuery
): Promise<PaginatedResult<Employee>> {
  const { data: response } = await api.get<PaginatedApiResponse<Employee>>(
    '/users/admin/users',
    { params: query }
  );
  return {
    data: requireApiData(response, 'Unable to load employees.'),
    pagination: response.pagination,
  };
}

export async function getEmployeeDetails(id: string): Promise<EmployeeDetails> {
  const { data: response } = await api.get<ApiResponse<EmployeeDetails>>(
    `/users/admin/users/${id}`
  );
  return requireApiData(response, 'Unable to load employee details.');
}

export async function createEmployee(
  input: CreateEmployeeInput
): Promise<CreateEmployeeResponse> {
  const { data: response } = await api.post<
    ApiResponse<CreateEmployeeResponse>
  >('/users/admin/users', input);
  return requireApiData(response, 'Unable to create employee.');
}

export async function updateEmployeeStatus(
  input: UpdateEmployeeStatusInput
): Promise<EmployeeStatusUpdate> {
  const { data: response } = await api.patch<ApiResponse<EmployeeStatusUpdate>>(
    `/users/admin/users/${input.id}/status`,
    { isActive: input.isActive }
  );
  return requireApiData(response, 'Unable to update employee status.');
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
