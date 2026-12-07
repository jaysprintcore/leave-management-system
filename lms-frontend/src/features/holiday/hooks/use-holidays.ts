import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { ApiError } from '@/types/api';

import {
  createBulkHolidays,
  createHoliday,
  deleteHoliday,
  getAdminHolidays,
  getCalendar,
  getHolidayImpact,
  getHolidays,
  getUpcomingHolidays,
  previewLeaveDates,
  updateHoliday,
} from '../services/holiday-service';
import {
  type BulkHolidayResponse,
  type CalendarData,
  type Holiday,
  type HolidayImpact,
  type HolidayInput,
  type LeavePreview,
  type LeavePreviewInput,
  type UpdateHolidayInput,
} from '../types/holiday';

export const holidayQueryKeys = {
  all: ['holidays'] as const,
  year: (year: number) => ['holidays', 'year', year] as const,
  upcoming: (limit: number) => ['holidays', 'upcoming', limit] as const,
  adminYear: (year: number) => ['admin', 'holidays', year] as const,
  calendar: (year: number, month: number) => ['calendar', year, month] as const,
  impact: (date: string) => ['admin', 'holiday-impact', date] as const,
};

function useInvalidateHolidayData() {
  const queryClient = useQueryClient();
  return async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: holidayQueryKeys.all }),
      queryClient.invalidateQueries({ queryKey: ['admin', 'holidays'] }),
      queryClient.invalidateQueries({ queryKey: ['calendar'] }),
      queryClient.invalidateQueries({ queryKey: ['leave', 'preview'] }),
    ]);
  };
}

export function useHolidaysQuery(year: number) {
  return useQuery<Holiday[], ApiError>({
    queryKey: holidayQueryKeys.year(year),
    queryFn: () => getHolidays(year),
  });
}

export function useAdminHolidaysQuery(year: number, enabled: boolean) {
  return useQuery<Holiday[], ApiError>({
    queryKey: holidayQueryKeys.adminYear(year),
    queryFn: () => getAdminHolidays(year),
    enabled,
  });
}

export function useUpcomingHolidaysQuery(limit: number) {
  return useQuery<Holiday[], ApiError>({
    queryKey: holidayQueryKeys.upcoming(limit),
    queryFn: () => getUpcomingHolidays(limit),
  });
}

export function useCalendarQuery(year: number, month: number) {
  return useQuery<CalendarData, ApiError>({
    queryKey: holidayQueryKeys.calendar(year, month),
    queryFn: () => getCalendar(year, month),
    placeholderData: previous => previous,
  });
}

export function useHolidayImpactQuery(date: string, enabled: boolean) {
  return useQuery<HolidayImpact, ApiError>({
    queryKey: holidayQueryKeys.impact(date),
    queryFn: () => getHolidayImpact(date),
    enabled: enabled && Boolean(date),
  });
}

export function useLeavePreviewQuery(
  input: LeavePreviewInput | null,
  enabled: boolean
) {
  return useQuery<LeavePreview, ApiError>({
    queryKey: [
      'leave',
      'preview',
      input?.startDate,
      input?.endDate,
      input?.dayType,
    ],
    queryFn: () => {
      if (!input) {
        throw new Error('Leave preview dates are required.');
      }
      return previewLeaveDates(input);
    },
    enabled: enabled && input !== null,
    placeholderData: previous => previous,
  });
}

export function useCreateHolidayMutation() {
  const invalidate = useInvalidateHolidayData();
  return useMutation<Holiday, ApiError, HolidayInput>({
    mutationFn: createHoliday,
    onSuccess: invalidate,
  });
}

export function useUpdateHolidayMutation() {
  const invalidate = useInvalidateHolidayData();
  return useMutation<Holiday, ApiError, UpdateHolidayInput>({
    mutationFn: updateHoliday,
    onSuccess: invalidate,
  });
}

export function useDeleteHolidayMutation() {
  const invalidate = useInvalidateHolidayData();
  return useMutation<Holiday, ApiError, string>({
    mutationFn: deleteHoliday,
    onSuccess: invalidate,
  });
}

export function useBulkHolidayMutation() {
  const invalidate = useInvalidateHolidayData();
  return useMutation<BulkHolidayResponse, ApiError, HolidayInput[]>({
    mutationFn: createBulkHolidays,
    onSuccess: invalidate,
  });
}
