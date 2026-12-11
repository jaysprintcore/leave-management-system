import { type LeaveDayType, type LeaveStatus } from '@/features/leave/types/leave';

export interface Holiday {
  id: string;
  date: string;
  name: string;
  description: string | null;
  isActive: boolean;
  createdById: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface CalendarHoliday {
  id: string;
  date: string;
  name: string;
}

export interface CalendarLeave {
  id: string;
  startDate: string;
  endDate: string;
  dayType: LeaveDayType;
  status: Extract<LeaveStatus, 'PENDING' | 'APPROVED'>;
  days: number;
}

export interface CalendarData {
  holidays: CalendarHoliday[];
  myLeaves: CalendarLeave[];
}

export interface HolidayImpact {
  affectedLeaveCount: number;
}

export interface HolidayInput {
  date: string;
  name: string;
  description?: string | null;
}

export interface UpdateHolidayInput {
  id: string;
  date?: string;
  name?: string;
  description?: string | null;
  isActive?: boolean;
}

export interface BulkHolidayResponse {
  createdCount: number;
}

export interface LeavePreviewInput {
  startDate: string;
  endDate: string;
  dayType: LeaveDayType;
}

export interface LeavePreview {
  workingDays: number;
  excluded: Array<{
    date: string;
    reason: 'WEEKEND' | 'HOLIDAY';
    name?: string;
  }>;
}
