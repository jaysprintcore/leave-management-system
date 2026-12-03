import { api } from '@/lib/api';
import { requireApiData } from '@/lib/api-response';
import { type ApiResponse } from '@/types/api';

import {
  type LeaveBalance,
  type LeaveRequest,
  type RejectLeaveInput,
  type SubmitLeaveInput,
} from '../types/leave';

export async function getLeaveRequests(): Promise<LeaveRequest[]> {
  const { data: response } =
    await api.get<ApiResponse<LeaveRequest[]>>('/leaves');
  return requireApiData(response, 'Unable to load leave requests.');
}

export async function getLeaveBalance(year: number): Promise<LeaveBalance> {
  const { data: response } = await api.get<ApiResponse<LeaveBalance>>(
    '/leaves/balance',
    { params: { year } }
  );
  return requireApiData(response, 'Unable to load leave balance.');
}

export async function submitLeaveRequest(
  input: SubmitLeaveInput
): Promise<LeaveRequest> {
  const { data: response } = await api.post<ApiResponse<LeaveRequest>>(
    '/leaves',
    input
  );
  return requireApiData(response, 'Unable to submit leave request.');
}

export async function cancelLeaveRequest(id: string): Promise<LeaveRequest> {
  const { data: response } = await api.post<ApiResponse<LeaveRequest>>(
    `/leaves/${id}/cancel`
  );
  return requireApiData(response, 'Unable to cancel leave request.');
}

export async function approveLeaveRequest(id: string): Promise<LeaveRequest> {
  const { data: response } = await api.post<ApiResponse<LeaveRequest>>(
    `/leaves/${id}/approve`
  );
  return requireApiData(response, 'Unable to approve leave request.');
}

export async function rejectLeaveRequest(
  input: RejectLeaveInput
): Promise<LeaveRequest> {
  const { data: response } = await api.post<ApiResponse<LeaveRequest>>(
    `/leaves/${input.id}/reject`,
    { reason: input.reason }
  );
  return requireApiData(response, 'Unable to reject leave request.');
}
