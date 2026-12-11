import { useQuery } from '@tanstack/react-query';

import { ApiError } from '@/types/api';

import { getEmployeeDetails } from '../services/admin-service';
import { type EmployeeDetails } from '../types/admin';

export function useEmployeeDetailsQuery(id: string | undefined) {
  return useQuery<EmployeeDetails, ApiError>({
    queryKey: ['admin', 'employees', id],
    queryFn: () => {
      if (!id) {
        throw new ApiError('Employee id is required.');
      }

      return getEmployeeDetails(id);
    },
    enabled: Boolean(id),
  });
}
