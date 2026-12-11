import { useMutation, useQueryClient } from '@tanstack/react-query';

import { ApiError } from '@/types/api';

import {
  approveLeaveRequest,
  cancelLeaveRequest,
  rejectLeaveRequest,
  submitLeaveRequest,
} from '../services/leave-service';
import {
  type LeaveRequest,
  type RejectLeaveInput,
  type SubmitLeaveInput,
} from '../types/leave';

function useInvalidateLeaveData() {
  const queryClient = useQueryClient();

  // Every leave mutation can affect both history/status views and available
  // balance, so refresh both query families after the server confirms success.
  return async () => {
    await queryClient.invalidateQueries({ queryKey: ['leave', 'requests'] });
    await queryClient.invalidateQueries({ queryKey: ['leave', 'balance'] });
  };
}

export function useSubmitLeaveMutation() {
  const invalidate = useInvalidateLeaveData();
  return useMutation<LeaveRequest, ApiError, SubmitLeaveInput>({
    mutationFn: submitLeaveRequest,
    onSuccess: invalidate,
  });
}

export function useCancelLeaveMutation() {
  const invalidate = useInvalidateLeaveData();
  return useMutation<LeaveRequest, ApiError, string>({
    mutationFn: cancelLeaveRequest,
    onSuccess: invalidate,
  });
}

export function useApproveLeaveMutation() {
  const invalidate = useInvalidateLeaveData();
  return useMutation<LeaveRequest, ApiError, string>({
    mutationFn: approveLeaveRequest,
    onSuccess: invalidate,
  });
}

export function useRejectLeaveMutation() {
  const invalidate = useInvalidateLeaveData();
  return useMutation<LeaveRequest, ApiError, RejectLeaveInput>({
    mutationFn: rejectLeaveRequest,
    onSuccess: invalidate,
  });
}
