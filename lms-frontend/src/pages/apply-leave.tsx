import { Button, DatePicker, Select } from 'antd';
import dayjs from 'dayjs';
import { useFormik } from 'formik';

import { useSubmitLeaveMutation } from '@/features/leave/hooks/use-leave-mutations';
import { type SubmitLeaveInput } from '@/features/leave/types/leave';
import { submitLeaveSchema } from '@/features/leave/validation/submit-leave-schema';
import { useAntdMessage } from '@/hooks/use-antd-message';

export default function ApplyLeavePage() {
  const mutation = useSubmitLeaveMutation();
  const message = useAntdMessage();
  const formik = useFormik<SubmitLeaveInput>({
    initialValues: { dayType: 'FULL', startDate: '', endDate: '', reason: '' },
    validationSchema: submitLeaveSchema,
    onSubmit: (input, { resetForm, setSubmitting }) => {
      mutation.mutate(
        { ...input, reason: input.reason.trim() },
        {
          onSuccess: () => {
            resetForm();
            void message.success('Leave request submitted.');
          },
          onError: (error) => {
            void message.error(error.message);
          },
          onSettled: () => setSubmitting(false),
        }
      );
    },
  });
  const { dayType, startDate } = formik.values;

  return (
    <section className="max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <p className="text-sm font-semibold uppercase tracking-[0.14em] text-brand-active">
        Employee workspace
      </p>
      <h1 className="mt-2 text-2xl font-semibold text-slate-950">
        Apply for leave
      </h1>
      <p className="mt-2 text-sm leading-6 text-slate-600">
        Weekends and configured holidays are excluded from the working-day
        count. Dates must be within the same year.
      </p>

      <form
        className="mt-7 space-y-5"
        noValidate
        onSubmit={formik.handleSubmit}
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label
              className="mb-1.5 block text-sm font-medium text-slate-700"
              htmlFor="dayType"
            >
              Day type
            </label>
            <Select
              aria-invalid={Boolean(formik.touched.dayType && formik.errors.dayType)}
              className="w-full"
              id="dayType"
              onBlur={() => void formik.setFieldTouched('dayType', true)}
              onChange={(value: SubmitLeaveInput['dayType']) => {
                void formik.setFieldValue('dayType', value);
                if (value !== 'FULL' && startDate) {
                  void formik.setFieldValue('endDate', startDate, true);
                }
              }}
              options={[
                { value: 'FULL', label: 'Full day' },
                { value: 'HALF_FIRST', label: 'First half' },
                { value: 'HALF_SECOND', label: 'Second half' },
              ]}
              status={
                formik.touched.dayType && formik.errors.dayType
                  ? 'error'
                  : undefined
              }
              value={dayType}
            />
            {formik.touched.dayType && formik.errors.dayType && (
              <p className="mt-1 text-sm text-red-600">
                {formik.errors.dayType}
              </p>
            )}
          </div>
          <div>
            <label
              className="mb-1.5 block text-sm font-medium text-slate-700"
              htmlFor="startDate"
            >
              First day
            </label>
            <DatePicker
              aria-invalid={Boolean(
                formik.touched.startDate && formik.errors.startDate
              )}
              className="w-full"
              format="YYYY-MM-DD"
              id="startDate"
              onBlur={() => void formik.setFieldTouched('startDate', true)}
              onChange={(date) => {
                const nextStartDate = date?.format('YYYY-MM-DD') ?? '';
                void formik.setFieldValue('startDate', nextStartDate);
                if (dayType !== 'FULL') {
                  void formik.setFieldValue('endDate', nextStartDate, true);
                }
              }}
              placeholder="Select date"
              status={
                formik.touched.startDate && formik.errors.startDate
                  ? 'error'
                  : undefined
              }
              value={startDate ? dayjs(startDate) : null}
            />
            {formik.touched.startDate && formik.errors.startDate && (
              <p className="mt-1 text-sm text-red-600">
                {formik.errors.startDate}
              </p>
            )}
          </div>
          <div>
            <label
              className="mb-1.5 block text-sm font-medium text-slate-700"
              htmlFor="endDate"
            >
              Last day
            </label>
            {dayType !== 'FULL' ? (
              <DatePicker
                aria-invalid={Boolean(
                  formik.touched.endDate && formik.errors.endDate
                )}
                className="w-full"
                disabled
                format="YYYY-MM-DD"
                id="endDate"
                placeholder="Select date"
                status={
                  formik.touched.endDate && formik.errors.endDate
                    ? 'error'
                    : undefined
                }
                value={startDate ? dayjs(startDate) : null}
              />
            ) : (
              <DatePicker
                aria-invalid={Boolean(
                  formik.touched.endDate && formik.errors.endDate
                )}
                className="w-full"
                format="YYYY-MM-DD"
                id="endDate"
                onBlur={() => void formik.setFieldTouched('endDate', true)}
                onChange={(date) =>
                  void formik.setFieldValue(
                    'endDate',
                    date?.format('YYYY-MM-DD') ?? ''
                  )
                }
                placeholder="Select date"
                status={
                  formik.touched.endDate && formik.errors.endDate
                    ? 'error'
                    : undefined
                }
                value={formik.values.endDate ? dayjs(formik.values.endDate) : null}
              />
            )}
            {formik.touched.endDate && formik.errors.endDate && (
              <p className="mt-1 text-sm text-red-600">
                {formik.errors.endDate}
              </p>
            )}
          </div>
        </div>

        <div>
          <label
            className="mb-1.5 block text-sm font-medium text-slate-700"
            htmlFor="reason"
          >
            Reason
          </label>
          <textarea
            className="min-h-32 w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-brand-primary focus:ring-4 focus:ring-brand-primary/10"
            id="reason"
            maxLength={1000}
            name="reason"
            onBlur={formik.handleBlur}
            onChange={formik.handleChange}
            value={formik.values.reason}
            aria-invalid={Boolean(formik.touched.reason && formik.errors.reason)}
          />
          {formik.touched.reason && formik.errors.reason && (
            <p className="mt-1 text-sm text-red-600">{formik.errors.reason}</p>
          )}
        </div>
        <Button
          disabled={formik.isSubmitting}
          htmlType="submit"
          loading={mutation.isPending}
          type="primary"
        >
          Submit request
        </Button>
      </form>
    </section>
  );
}
