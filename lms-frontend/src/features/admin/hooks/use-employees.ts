import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { ApiError } from '@/types/api';

import {
  createEmployee,
  deactivateEmployee,
  getEmployees,
} from '../services/admin-service';
import {
  type CreateEmployeeInput,
  type CreateEmployeeResponse,
  type DeactivatedEmployee,
  type Employee,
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

export function useDeactivateEmployeeMutation() {
  const queryClient = useQueryClient();

  return useMutation<DeactivatedEmployee, ApiError, string>({
    mutationFn: deactivateEmployee,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin', 'employees'] });
    },
  });
}
