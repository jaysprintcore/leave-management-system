import { useQuery } from '@tanstack/react-query';

import { ApiError } from '@/types/api';

import { getLeaveBalance, getLeaveRequests } from '../services/leave-service';
import { type LeaveBalance, type LeaveRequest } from '../types/leave';

export function useLeaveRequestsQuery() {
  return useQuery<LeaveRequest[], ApiError>({
    queryKey: ['leave', 'requests'],
    queryFn: getLeaveRequests,
  });
}

export function useLeaveBalanceQuery(year: number) {
  return useQuery<LeaveBalance, ApiError>({
    queryKey: ['leave', 'balance', year],
    queryFn: () => getLeaveBalance(year),
  });
}
