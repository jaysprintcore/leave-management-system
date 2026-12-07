import { yupResolver } from '@hookform/resolvers/yup';
import { Button, Select } from 'antd';
import { useEffect } from 'react';
import { Controller, type SubmitHandler, useForm } from 'react-hook-form';

import { useSubmitLeaveMutation } from '@/features/leave/hooks/use-leave-mutations';
import { type SubmitLeaveInput } from '@/features/leave/types/leave';
import { submitLeaveSchema } from '@/features/leave/validation/submit-leave-schema';

export default function ApplyLeavePage() {
  const mutation = useSubmitLeaveMutation();
  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<SubmitLeaveInput>({
    resolver: yupResolver(submitLeaveSchema),
    defaultValues: { dayType: 'FULL' },
  });
  const dayType = watch('dayType');
  const startDate = watch('startDate');

  useEffect(() => {
    if (dayType !== 'FULL' && startDate) {
      setValue('endDate', startDate, { shouldValidate: true });
    }
  }, [dayType, setValue, startDate]);

  const onSubmit: SubmitHandler<SubmitLeaveInput> = (input) => {
    mutation.mutate(input, { onSuccess: () => reset() });
  };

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
        onSubmit={(event) => {
          void handleSubmit(onSubmit)(event);
        }}
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label
              className="mb-1.5 block text-sm font-medium text-slate-700"
              htmlFor="dayType"
            >
              Day type
            </label>
            <Controller
              control={control}
              name="dayType"
              render={({ field }) => (
                <Select
                  aria-invalid={Boolean(errors.dayType)}
                  className="w-full"
                  id="dayType"
                  onChange={field.onChange}
                  options={[
                    { value: 'FULL', label: 'Full day' },
                    { value: 'HALF_FIRST', label: 'First half' },
                    { value: 'HALF_SECOND', label: 'Second half' },
                  ]}
                  status={errors.dayType ? 'error' : undefined}
                  value={field.value}
                />
              )}
            />
            {errors.dayType && (
              <p className="mt-1 text-sm text-red-600">
                {errors.dayType.message}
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
            <input
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-brand-primary focus:ring-4 focus:ring-brand-primary/10"
              id="startDate"
              type="date"
              {...register('startDate')}
              aria-invalid={Boolean(errors.startDate)}
            />
            {errors.startDate && (
              <p className="mt-1 text-sm text-red-600">
                {errors.startDate.message}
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
              <>
                <input
                  aria-invalid={Boolean(errors.endDate)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-brand-primary focus:ring-4 focus:ring-brand-primary/10 disabled:cursor-not-allowed disabled:bg-slate-100"
                  disabled
                  id="endDate"
                  type="date"
                  value={startDate ?? ''}
                />
                <input type="hidden" {...register('endDate')} />
              </>
            ) : (
              <input
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-brand-primary focus:ring-4 focus:ring-brand-primary/10"
                id="endDate"
                type="date"
                {...register('endDate')}
                aria-invalid={Boolean(errors.endDate)}
              />
            )}
            {errors.endDate && (
              <p className="mt-1 text-sm text-red-600">
                {errors.endDate.message}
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
            {...register('reason')}
            aria-invalid={Boolean(errors.reason)}
          />
          {errors.reason && (
            <p className="mt-1 text-sm text-red-600">{errors.reason.message}</p>
          )}
        </div>

        {mutation.isError && (
          <p className="text-sm text-red-700" role="alert">
            {mutation.error.message}
          </p>
        )}
        {mutation.isSuccess && (
          <p className="text-sm text-emerald-700" role="status">
            Leave request submitted.
          </p>
        )}
        <Button htmlType="submit" loading={mutation.isPending} type="primary">
          Submit request
        </Button>
      </form>
    </section>
  );
}
