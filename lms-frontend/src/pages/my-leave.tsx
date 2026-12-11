import { Button, Pagination, Popconfirm, Select } from 'antd';
import type { TableColumnsType } from 'antd';
import { useState } from 'react';

import { CommonPagination } from '@/components/common/common-pagination';
import { DynamicTable } from '@/components/common/dynamic-table';
import { useCancelLeaveMutation } from '@/features/leave/hooks/use-leave-mutations';
import { useLeaveRequestsQuery } from '@/features/leave/hooks/use-leave-queries';
import {
  type LeaveListQuery,
  type LeaveRequest,
  type LeaveStatus,
} from '@/features/leave/types/leave';

function displayDate(value: string): string {
  const [year, month, day] = value.slice(0, 10).split('-');
  return `${month}/${day}/${year}`;
}

function statusStyle(status: LeaveRequest['status']): string {
  if (status === 'APPROVED') return 'bg-emerald-50 text-emerald-800';
  if (status === 'REJECTED') return 'bg-red-50 text-red-800';
  if (status === 'CANCELLED') return 'bg-slate-100 text-slate-600';
  return 'bg-amber-50 text-amber-800';
}

function dayTypeLabel(dayType: LeaveRequest['dayType']): string {
  if (dayType === 'HALF_FIRST') return 'First half';
  if (dayType === 'HALF_SECOND') return 'Second half';
  return 'Full day';
}

export default function MyLeavePage() {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [status, setStatus] = useState<LeaveStatus | 'ALL'>('ALL');
  const query: LeaveListQuery = {
    page,
    limit,
    status,
  };
  const requestsQuery = useLeaveRequestsQuery(query);
  const cancelMutation = useCancelLeaveMutation();
  const changeFilter = (callback: () => void) => {
    callback();
    setPage(1);
  };
  const columns: TableColumnsType<LeaveRequest> = [
    {
      title: 'Dates',
      key: 'dates',
      render: (_value, request) => (
        <span className="font-medium text-slate-950">
          {displayDate(request.startDate)} – {displayDate(request.endDate)}
        </span>
      ),
    },
    {
      title: 'Leave type',
      dataIndex: 'dayType',
      key: 'dayType',
      render: (dayType: LeaveRequest['dayType']) => dayTypeLabel(dayType),
    },
    {
      title: 'Working days',
      dataIndex: 'days',
      key: 'days',
      render: (days: number) => `${days} day${days === 1 ? '' : 's'}`,
    },
    {
      title: 'Reason',
      dataIndex: 'reason',
      key: 'reason',
      render: (reason: string, request) => (
        <div className="whitespace-pre-wrap">
          <p>{reason}</p>
          {request.rejectionReason && (
            <p className="mt-1 text-sm text-red-700">
              Rejection reason: {request.rejectionReason}
            </p>
          )}
        </div>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (requestStatus: LeaveRequest['status']) => (
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyle(requestStatus)}`}
        >
          {requestStatus}
        </span>
      ),
    },
    {
      title: 'Actions',
      key: 'actions',
      render: (_value, request) =>
        request.status === 'PENDING' ? (
          <Popconfirm
            cancelText="Keep request"
            description="You can cancel only before an administrator decides this request. The cancelled request will remain in your history."
            okButtonProps={{
              danger: true,
              loading:
                cancelMutation.isPending &&
                cancelMutation.variables === request.id,
            }}
            okText="Cancel request"
            onConfirm={() => cancelMutation.mutate(request.id)}
            title="Cancel this leave request?"
          >
            <Button
              danger
              loading={
                cancelMutation.isPending &&
                cancelMutation.variables === request.id
              }
              size="small"
            >
              Cancel request
            </Button>
          </Popconfirm>
        ) : (
          <span className="text-sm text-slate-400">—</span>
        ),
    },
  ];

  return (
    <section className="space-y-5">
      <header>
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-brand-active">
          Employee workspace
        </p>
        <h1 className="mt-2 text-3xl font-semibold text-slate-950">
          My leave requests
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          You can cancel a request only while it is pending. Cancelled requests
          remain in your history.
        </p>
      </header>

      <div className="flex flex-wrap items-end gap-3 rounded-xl bg-white p-4">
        <label
          className="inline-flex items-center gap-2 text-sm text-slate-700"
          htmlFor="leave-status-filter"
        >
          Status
          <Select<LeaveStatus | 'ALL'>
            aria-label="Status filter"
            className="ml-2 w-40"
            id="leave-status-filter"
            onChange={(value) => changeFilter(() => setStatus(value))}
            options={[
              { value: 'ALL', label: 'All statuses' },
              { value: 'PENDING', label: 'Pending' },
              { value: 'APPROVED', label: 'Approved' },
              { value: 'REJECTED', label: 'Rejected' },
              { value: 'CANCELLED', label: 'Cancelled' },
            ]}
            value={status}
          />
        </label>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <DynamicTable
          columns={columns}
          data={requestsQuery.data?.data ?? []}
          emptyText="No leave requests match these filters."
          error={requestsQuery.isError ? requestsQuery.error.message : undefined}
          loading={requestsQuery.isLoading}
          onRetry={() => {
            void requestsQuery.refetch();
          }}
          pagination={false}
          rowKey="id"
        />
        {requestsQuery.data &&
          requestsQuery.data.pagination.total > 0 && (
            <div className="flex justify-end border-t border-slate-100 p-4">
              <Pagination
                {...CommonPagination({
                  current: page,
                  pageSize: limit,
                  total: requestsQuery.data.pagination.total,
                  pageSizeOptions: [5, 10, 20, 50, 100],
                  showQuickJumper: false,
                  showTotal: (total) => `${total} requests`,
                  onChange: (nextPage, nextLimit) => {
                    setLimit(nextLimit);
                    setPage(nextLimit === limit ? nextPage : 1);
                  },
                })}
              />
            </div>
          )}
      </div>
      {cancelMutation.isError && (
        <p className="text-sm text-red-700" role="alert">
          {cancelMutation.error.message}
        </p>
      )}
    </section>
  );
}
