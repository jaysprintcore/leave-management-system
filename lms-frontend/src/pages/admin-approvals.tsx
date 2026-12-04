import { Button, Input, Modal, Pagination } from 'antd';
import { useState } from 'react';

import {
  useApproveLeaveMutation,
  useRejectLeaveMutation,
} from '@/features/leave/hooks/use-leave-mutations';
import { useLeaveRequestsQuery } from '@/features/leave/hooks/use-leave-queries';
import {
  type LeaveListQuery,
  type LeaveListSort,
  type LeaveRequest,
  type LeaveStatus,
} from '@/features/leave/types/leave';

export default function AdminApprovalsPage() {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [status, setStatus] = useState<LeaveStatus | 'ALL'>('PENDING');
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
  const approveMutation = useApproveLeaveMutation();
  const rejectMutation = useRejectLeaveMutation();
  const [selectedRequest, setSelectedRequest] = useState<LeaveRequest | null>(
    null
  );
  const [rejectionReason, setRejectionReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const changeFilter = (callback: () => void) => {
    callback();
    setPage(1);
  };

  const submitRejection = () => {
    const reason = rejectionReason.trim();
    if (!selectedRequest) return;
    if (!reason) {
      setReasonError('A rejection reason is required.');
      return;
    }

    rejectMutation.mutate(
      { id: selectedRequest.id, reason },
      {
        onSuccess: () => {
          setSelectedRequest(null);
          setRejectionReason('');
          setReasonError('');
        },
      }
    );
  };

  const closeRejection = () => {
    setSelectedRequest(null);
    setRejectionReason('');
    setReasonError('');
  };

  return (
    <section className="space-y-5">
      <header>
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-teal-700">
          Administration
        </p>
        <h1 className="mt-2 text-3xl font-semibold text-slate-950">
          Leave approvals
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Review pending requests. Rejections require a reason.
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
            <option value="PENDING">Pending</option>
            <option value="ALL">All statuses</option>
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
          Loading pending requests…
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
                  <h2 className="font-semibold text-slate-950">
                    {request.user.fullName}
                  </h2>
                  <p className="text-sm text-slate-500">{request.user.email}</p>
                </div>
                <p className="text-sm font-medium text-slate-700">
                  {request.dayType === 'FULL'
                    ? 'Full day'
                    : request.dayType === 'HALF_FIRST'
                      ? 'First half'
                      : 'Second half'}{' '}
                  · {request.days} working day{request.days === 1 ? '' : 's'}
                </p>
              </div>
              <p className="mt-4 text-sm font-medium text-slate-800">
                {request.startDate.slice(0, 10)} –{' '}
                {request.endDate.slice(0, 10)}
              </p>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">
                {request.reason}
              </p>
              {request.status === 'PENDING' ? (
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button
                    loading={
                      approveMutation.isPending &&
                      approveMutation.variables === request.id
                    }
                    onClick={() => approveMutation.mutate(request.id)}
                    type="primary"
                  >
                    Approve
                  </Button>
                  <Button
                    danger
                    onClick={() => {
                      setSelectedRequest(request);
                    }}
                  >
                    Reject
                  </Button>
                </div>
              ) : (
                <p className="mt-4 text-sm font-medium text-slate-600">
                  {request.status}
                </p>
              )}
            </article>
          ))}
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

      {(approveMutation.isError || rejectMutation.isError) && (
        <p className="text-sm text-red-700" role="alert">
          {approveMutation.error?.message ?? rejectMutation.error?.message}
        </p>
      )}

      <Modal
        cancelText="Keep pending"
        confirmLoading={rejectMutation.isPending}
        okText="Reject request"
        onCancel={closeRejection}
        onOk={submitRejection}
        open={Boolean(selectedRequest)}
        title="Reject leave request"
      >
        <p className="mb-3 text-sm text-slate-600">
          Enter the reason that will be recorded for this decision.
        </p>
        <Input.TextArea
          autoSize={{ minRows: 3, maxRows: 6 }}
          maxLength={1000}
          onChange={(event) => {
            setRejectionReason(event.target.value);
            setReasonError('');
          }}
          value={rejectionReason}
        />
        {reasonError && (
          <p className="mt-2 text-sm text-red-700" role="alert">
            {reasonError}
          </p>
        )}
      </Modal>
    </section>
  );
}
