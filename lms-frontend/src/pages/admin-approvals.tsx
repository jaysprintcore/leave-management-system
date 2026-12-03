import { Button, Input, Modal } from 'antd';
import { useState } from 'react';

import {
  useApproveLeaveMutation,
  useRejectLeaveMutation,
} from '@/features/leave/hooks/use-leave-mutations';
import { useLeaveRequestsQuery } from '@/features/leave/hooks/use-leave-queries';
import { type LeaveRequest } from '@/features/leave/types/leave';

export default function AdminApprovalsPage() {
  const requestsQuery = useLeaveRequestsQuery();
  const approveMutation = useApproveLeaveMutation();
  const rejectMutation = useRejectLeaveMutation();
  const [selectedRequest, setSelectedRequest] = useState<LeaveRequest | null>(
    null
  );
  const [rejectionReason, setRejectionReason] = useState('');
  const [reasonError, setReasonError] = useState('');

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
      ) : !requestsQuery.data || requestsQuery.data.length === 0 ? (
        <p className="rounded-xl bg-white p-6 text-sm text-slate-600">
          There are no pending leave requests.
        </p>
      ) : (
        <div className="space-y-3">
          {requestsQuery.data.map((request) => (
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
                  {request.days} working day{request.days === 1 ? '' : 's'}
                </p>
              </div>
              <p className="mt-4 text-sm font-medium text-slate-800">
                {request.startDate.slice(0, 10)} –{' '}
                {request.endDate.slice(0, 10)}
              </p>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">
                {request.reason}
              </p>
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
            </article>
          ))}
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
