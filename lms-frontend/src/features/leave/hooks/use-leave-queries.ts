import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { ApiError } from '@/types/api';

import { getLeaveBalance, getLeaveRequests } from '../services/leave-service';
import { type LeaveBalance, type LeaveListQuery } from '../types/leave';

export function useLeaveRequestsQuery(query: LeaveListQuery) {
  return useQuery({
    queryKey: ['leave', 'requests', query],
    queryFn: () => getLeaveRequests(query),
    placeholderData: keepPreviousData,
  });
}

export function useLeaveBalanceQuery(year: number) {
  return useQuery<LeaveBalance, ApiError>({
    queryKey: ['leave', 'balance', year],
    queryFn: () => getLeaveBalance(year),
  });
}
