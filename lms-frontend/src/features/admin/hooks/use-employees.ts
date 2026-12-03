import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { ApiError } from '@/types/api';

import {
  createEmployee,
  deleteEmployee,
  updateEmployeeStatus,
  getEmployees,
} from '../services/admin-service';
import {
  type CreateEmployeeInput,
  type CreateEmployeeResponse,
  type Employee,
  type EmployeeStatusUpdate,
  type SoftDeletedEmployee,
  type UpdateEmployeeStatusInput,
} from '../types/admin';

export function useEmployeesQuery() {
  return useQuery<Employee[], ApiError>({
    queryKey: ['admin', 'employees'],
    queryFn: getEmployees,
  });
}

export function useCreateEmployeeMutation() {
  const queryClient = useQueryClient();

  return useMutation<CreateEmployeeResponse, ApiError, CreateEmployeeInput>({
    mutationFn: createEmployee,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin', 'employees'] });
    },
  });
}

export function useDeleteEmployeeMutation() {
  const queryClient = useQueryClient();

  return useMutation<SoftDeletedEmployee, ApiError, string>({
    mutationFn: deleteEmployee,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin', 'employees'] });
    },
  });
}

export function useUpdateEmployeeStatusMutation() {
  const queryClient = useQueryClient();

  return useMutation<
    EmployeeStatusUpdate,
    ApiError,
    UpdateEmployeeStatusInput
  >({
    mutationFn: updateEmployeeStatus,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin', 'employees'] });
    },
  });
}
