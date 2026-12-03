import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { ApiError } from '@/types/api';

import {
  getLeaveSettings,
  updateLeaveSettings,
} from '../services/admin-service';
import {
  type LeaveSettings,
  type UpdateLeaveSettingsInput,
} from '../types/admin';

const leaveSettingsQueryKey = ['admin', 'leave-settings'];

export function useLeaveSettingsQuery() {
  return useQuery<LeaveSettings, ApiError>({
    queryKey: leaveSettingsQueryKey,
    queryFn: getLeaveSettings,
  });
}

export function useUpdateLeaveSettingsMutation() {
  const queryClient = useQueryClient();

  return useMutation<LeaveSettings, ApiError, UpdateLeaveSettingsInput>({
    mutationFn: updateLeaveSettings,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: leaveSettingsQueryKey });
    },
  });
}
