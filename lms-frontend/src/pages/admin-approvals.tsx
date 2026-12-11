import { Button, Input, Modal, Pagination, Select } from 'antd';
import { useFormik } from 'formik';
import { useState } from 'react';
import * as yup from 'yup';

import {
  useApproveLeaveMutation,
  useRejectLeaveMutation,
} from '@/features/leave/hooks/use-leave-mutations';
import { useLeaveRequestsQuery } from '@/features/leave/hooks/use-leave-queries';
import {
  type LeaveListQuery,
  type LeaveRequest,
  type LeaveStatus,
} from '@/features/leave/types/leave';
import { useAntdMessage } from '@/hooks/use-antd-message';

interface RejectFormValues {
  reason: string;
}

const rejectFormSchema = yup.object({
  reason: yup
    .string()
    .trim()
    .max(1000, 'Rejection reason cannot exceed 1000 characters')
    .required('A rejection reason is required.'),
});

export default function AdminApprovalsPage() {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [status, setStatus] = useState<LeaveStatus | 'ALL'>('PENDING');
  const query: LeaveListQuery = {
    page,
    limit,
    status,
  };
  const requestsQuery = useLeaveRequestsQuery(query);
  const approveMutation = useApproveLeaveMutation();
  const rejectMutation = useRejectLeaveMutation();
  const [selectedRequest, setSelectedRequest] = useState<LeaveRequest | null>(
    null
  );
  const message = useAntdMessage();
  const rejectionFormik = useFormik<RejectFormValues>({
    initialValues: { reason: '' },
    validationSchema: rejectFormSchema,
    onSubmit: ({ reason }, { setSubmitting }) => {
      if (!selectedRequest) {
        setSubmitting(false);
        return;
      }

      rejectMutation.mutate(
        { id: selectedRequest.id, reason: reason.trim() },
        {
          onSuccess: () => {
            setSelectedRequest(null);
            void message.success('Leave request rejected.');
          },
          onError: (error) => {
            void message.error(error.message);
          },
          onSettled: () => setSubmitting(false),
        }
      );
    },
  });
  const changeFilter = (callback: () => void) => {
    callback();
    setPage(1);
  };

  const closeRejection = () => {
    setSelectedRequest(null);
    rejectionFormik.resetForm();
  };

  return (
    <section className="space-y-5">
      <header>
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-brand-active">
          Administration
        </p>
        <h1 className="mt-2 text-3xl font-semibold text-slate-950">
          Leave approvals
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Review pending requests. Rejections require a reason.
        </p>
      </header>

      <div className="flex flex-wrap items-center gap-3 rounded-xl bg-white p-4">
        <label className="inline-flex items-center gap-2 text-sm text-slate-700">
          Status
          <Select<LeaveStatus | 'ALL'>
            aria-label="Status filter"
            className="w-40"
            onChange={(value) => changeFilter(() => setStatus(value))}
            options={[
              { value: 'PENDING', label: 'Pending' },
              { value: 'ALL', label: 'All statuses' },
              { value: 'APPROVED', label: 'Approved' },
              { value: 'REJECTED', label: 'Rejected' },
              { value: 'CANCELLED', label: 'Cancelled' },
            ]}
            value={status}
          />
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
                    onClick={() =>
                      approveMutation.mutate(request.id, {
                        onSuccess: () => {
                          void message.success('Leave request approved.');
                        },
                        onError: (error) => {
                          void message.error(error.message);
                        },
                      })
                    }
                    type="primary"
                  >
                    Approve
                  </Button>
                  <Button
                    danger
                    onClick={() => {
                      rejectionFormik.resetForm();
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

      <Modal
        cancelText="Keep pending"
        confirmLoading={rejectMutation.isPending}
        okText="Reject request"
        onCancel={closeRejection}
        onOk={() => void rejectionFormik.submitForm()}
        open={Boolean(selectedRequest)}
        title="Reject leave request"
      >
        <form noValidate onSubmit={rejectionFormik.handleSubmit}>
          <p className="mb-3 text-sm text-slate-600">
            Enter the reason that will be recorded for this decision.
          </p>
          <Input.TextArea
            autoSize={{ minRows: 3, maxRows: 6 }}
            maxLength={1000}
            name="reason"
            onBlur={rejectionFormik.handleBlur}
            onChange={rejectionFormik.handleChange}
            value={rejectionFormik.values.reason}
          />
          {rejectionFormik.touched.reason && rejectionFormik.errors.reason && (
            <p className="mt-2 text-sm text-red-700" role="alert">
              {rejectionFormik.errors.reason}
            </p>
          )}
        </form>
      </Modal>
    </section>
  );
}
