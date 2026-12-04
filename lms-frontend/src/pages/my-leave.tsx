import { Button, Pagination, Popconfirm } from 'antd';
import { useState } from 'react';

import { useCancelLeaveMutation } from '@/features/leave/hooks/use-leave-mutations';
import { useLeaveRequestsQuery } from '@/features/leave/hooks/use-leave-queries';
import {
  type LeaveListQuery,
  type LeaveListSort,
  type LeaveRequest,
  type LeaveStatus,
} from '@/features/leave/types/leave';

function displayDate(value: string): string {
  return value.slice(0, 10);
}

function statusStyle(status: LeaveRequest['status']): string {
  if (status === 'APPROVED') return 'bg-emerald-50 text-emerald-800';
  if (status === 'REJECTED') return 'bg-red-50 text-red-800';
  if (status === 'CANCELLED') return 'bg-slate-100 text-slate-600';
  return 'bg-amber-50 text-amber-800';
}

export default function MyLeavePage() {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [status, setStatus] = useState<LeaveStatus | 'ALL'>('ALL');
  const [year, setYear] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sort, setSort] = useState<LeaveListSort>('createdAt');
  const [order, setOrder] = useState<'asc' | 'desc'>('desc');
  const query: LeaveListQuery = {
    page,
    limit,
    sort,
    order,
    status,
    year: year ? Number(year) : undefined,
    startDate: startDate || undefined,
    endDate: endDate || undefined,
  };
  const requestsQuery = useLeaveRequestsQuery(query);
  const cancelMutation = useCancelLeaveMutation();
  const changeFilter = (callback: () => void) => {
    callback();
    setPage(1);
  };

  return (
    <section className="space-y-5">
      <header>
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-teal-700">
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
        <label className="text-sm text-slate-700">
          Status
          <select
            className="ml-2 rounded-md border border-slate-300 px-2 py-1.5"
            onChange={(event) =>
              changeFilter(() =>
                setStatus(event.target.value as LeaveStatus | 'ALL')
              )
            }
            value={status}
          >
            <option value="ALL">All statuses</option>
            <option value="PENDING">Pending</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </label>
        <label className="text-sm text-slate-700">
          Year
          <input
            className="ml-2 w-24 rounded-md border border-slate-300 px-2 py-1.5"
            max="9999"
            min="1900"
            onChange={(event) =>
              changeFilter(() => setYear(event.target.value))
            }
            type="number"
            value={year}
          />
        </label>
        <label className="text-sm text-slate-700">
          From
          <input
            className="ml-2 rounded-md border border-slate-300 px-2 py-1.5"
            onChange={(event) =>
              changeFilter(() => setStartDate(event.target.value))
            }
            type="date"
            value={startDate}
          />
        </label>
        <label className="text-sm text-slate-700">
          Through
          <input
            className="ml-2 rounded-md border border-slate-300 px-2 py-1.5"
            onChange={(event) =>
              changeFilter(() => setEndDate(event.target.value))
            }
            type="date"
            value={endDate}
          />
        </label>
        <label className="text-sm text-slate-700">
          Sort
          <select
            className="ml-2 rounded-md border border-slate-300 px-2 py-1.5"
            onChange={(event) =>
              changeFilter(() => setSort(event.target.value as LeaveListSort))
            }
            value={sort}
          >
            <option value="createdAt">Submitted</option>
            <option value="startDate">Start date</option>
            <option value="endDate">End date</option>
            <option value="status">Status</option>
            <option value="days">Days</option>
          </select>
        </label>
        <label className="text-sm text-slate-700">
          Order
          <select
            className="ml-2 rounded-md border border-slate-300 px-2 py-1.5"
            onChange={(event) =>
              changeFilter(() => setOrder(event.target.value as 'asc' | 'desc'))
            }
            value={order}
          >
            <option value="desc">Newest first</option>
            <option value="asc">Oldest first</option>
          </select>
        </label>
      </div>

      {requestsQuery.isLoading ? (
        <p
          className="rounded-xl bg-white p-6 text-sm text-slate-600"
          role="status"
        >
          Loading your requests…
        </p>
      ) : requestsQuery.isError ? (
        <p
          className="rounded-xl bg-white p-6 text-sm text-red-700"
          role="alert"
        >
          {requestsQuery.error.message}
        </p>
      ) : !requestsQuery.data || requestsQuery.data.data.length === 0 ? (
        <p className="rounded-xl bg-white p-6 text-sm text-slate-600">
          No leave requests match these filters.
        </p>
      ) : (
        <div className="space-y-3">
          {requestsQuery.data.data.map((request) => (
            <article
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              key={request.id}
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="font-semibold text-slate-950">
                    {displayDate(request.startDate)} –{' '}
                    {displayDate(request.endDate)}
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    {request.dayType === 'FULL'
                      ? 'Full day'
                      : request.dayType === 'HALF_FIRST'
                        ? 'First half'
                        : 'Second half'}{' '}
                    · {request.days} working day{request.days === 1 ? '' : 's'}
                  </p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyle(request.status)}`}
                >
                  {request.status}
                </span>
              </div>
              <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                {request.reason}
              </p>
              {request.rejectionReason && (
                <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800">
                  Rejection reason: {request.rejectionReason}
                </p>
              )}
              {request.status === 'PENDING' && (
                <div className="mt-4">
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
                </div>
              )}
              {requestsQuery.data && (
                <div className="flex justify-end">
                  <Pagination
                    current={page}
                    pageSize={limit}
                    pageSizeOptions={[5, 10, 20, 50, 100]}
                    showSizeChanger
                    showTotal={(total) => `${total} requests`}
                    total={requestsQuery.data.pagination.total}
                    onChange={(nextPage, nextLimit) => {
                      setLimit(nextLimit);
                      setPage(nextLimit === limit ? nextPage : 1);
                    }}
                  />
                </div>
              )}
            </article>
          ))}
        </div>
      )}
      {cancelMutation.isError && (
        <p className="text-sm text-red-700" role="alert">
          {cancelMutation.error.message}
        </p>
      )}
    </section>
  );
}
