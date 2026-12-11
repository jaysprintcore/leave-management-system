import { api } from '@/lib/api';
import { requireApiData } from '@/lib/api-response';
import { type ApiResponse } from '@/types/api';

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

export async function getHolidays(year: number): Promise<Holiday[]> {
  const { data: response } = await api.get<ApiResponse<Holiday[]>>('/holidays', {
    params: { year },
  });
  return requireApiData(response, 'Unable to load holidays.');
}

export async function getUpcomingHolidays(limit: number): Promise<Holiday[]> {
  const { data: response } = await api.get<ApiResponse<Holiday[]>>('/holidays', {
    params: { upcoming: limit },
  });
  return requireApiData(response, 'Unable to load upcoming holidays.');
}

export async function getAdminHolidays(year: number): Promise<Holiday[]> {
  const { data: response } = await api.get<ApiResponse<Holiday[]>>(
    '/admin/holidays',
    { params: { year } }
  );
  return requireApiData(response, 'Unable to load holiday management data.');
}

export async function getHolidayImpact(date: string): Promise<HolidayImpact> {
  const { data: response } = await api.get<ApiResponse<HolidayImpact>>(
    '/admin/holidays/impact',
    { params: { date } }
  );
  return requireApiData(response, 'Unable to check leave impact.');
}

export async function getCalendar(
  year: number,
  month: number
): Promise<CalendarData> {
  const { data: response } = await api.get<ApiResponse<CalendarData>>(
    '/calendar',
    { params: { year, month } }
  );
  return requireApiData(response, 'Unable to load the calendar.');
}

export async function createHoliday(input: HolidayInput): Promise<Holiday> {
  const { data: response } = await api.post<ApiResponse<Holiday>>(
    '/admin/holidays',
    input
  );
  return requireApiData(response, 'Unable to create holiday.');
}

export async function updateHoliday(input: UpdateHolidayInput): Promise<Holiday> {
  const { id, ...body } = input;
  const { data: response } = await api.put<ApiResponse<Holiday>>(
    `/admin/holidays/${id}`,
    body
  );
  return requireApiData(response, 'Unable to update holiday.');
}

export async function deleteHoliday(id: string): Promise<Holiday> {
  const { data: response } = await api.delete<ApiResponse<Holiday>>(
    `/admin/holidays/${id}`
  );
  return requireApiData(response, 'Unable to delete holiday.');
}

export async function createBulkHolidays(
  holidays: HolidayInput[]
): Promise<BulkHolidayResponse> {
  const { data: response } = await api.post<ApiResponse<BulkHolidayResponse>>(
    '/admin/holidays/bulk',
    { holidays }
  );
  return requireApiData(response, 'Unable to create holidays.');
}

export async function previewLeaveDates(
  input: LeavePreviewInput
): Promise<LeavePreview> {
  const { data: response } = await api.get<ApiResponse<LeavePreview>>(
    '/leaves/preview',
    { params: input }
  );
  return requireApiData(response, 'Unable to preview leave dates.');
}
