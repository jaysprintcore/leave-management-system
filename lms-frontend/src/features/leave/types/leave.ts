export type LeaveStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
export type LeaveDayType = 'FULL' | 'HALF_FIRST' | 'HALF_SECOND';
export type LeaveListSort =
  | 'createdAt'
  | 'startDate'
  | 'endDate'
  | 'status'
  | 'days';

export interface LeaveListQuery {
  page: number;
  limit: number;
  sort?: LeaveListSort;
  order?: 'asc' | 'desc';
  status?: LeaveStatus | 'ALL';
  startDate?: string;
  endDate?: string;
  year?: number;
  employeeId?: string;
}

export interface LeaveRequest {
  id: string;
  userId: string;
  balanceId: string;
  startDate: string;
  endDate: string;
  dayType: LeaveDayType;
  days: number;
  reason: string;
  status: LeaveStatus;
  rejectionReason: string | null;
  createdAt: string;
  user: {
    id: string;
    fullName: string;
    email: string;
  };
}

export interface SubmitLeaveInput {
  startDate: string;
  endDate: string;
  reason: string;
  dayType: LeaveDayType;
}

export interface LeaveBalance {
  id: string;
  year: number;
  quota: number;
  openingBalance: number;
  used: number;
  pending: number;
  closingBalance: number;
}

export interface RejectLeaveInput {
  id: string;
  reason: string;
}
