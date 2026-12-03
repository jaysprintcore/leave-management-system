export type LeaveStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

export interface LeaveRequest {
  id: string;
  userId: string;
  balanceId: string;
  startDate: string;
  endDate: string;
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
