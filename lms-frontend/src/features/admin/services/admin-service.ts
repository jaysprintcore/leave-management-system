import { api } from '@/lib/api';
import { requireApiData } from '@/lib/api-response';
import { type ApiResponse } from '@/types/api';

import {
  type CreateEmployeeInput,
  type CreateEmployeeResponse,
  type DeactivatedEmployee,
  type Employee,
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

export async function deactivateEmployee(
  id: string
): Promise<DeactivatedEmployee> {
  const { data: response } = await api.delete<ApiResponse<DeactivatedEmployee>>(
    `/users/${id}`
  );
  return requireApiData(response, 'Unable to deactivate employee.');
}
