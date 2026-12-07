import { yupResolver } from '@hookform/resolvers/yup';
import { Button } from 'antd';
import { useEffect } from 'react';
import { type SubmitHandler, useForm } from 'react-hook-form';

import {
  useLeaveSettingsQuery,
  useUpdateLeaveSettingsMutation,
} from '@/features/admin/hooks/use-leave-settings';
import { type LeaveSettings } from '@/features/admin/types/admin';
import { leaveSettingsSchema } from '@/features/admin/validation/leave-settings-schema';

export default function AdminSettingsPage() {
  const leaveSettingsQuery = useLeaveSettingsQuery();
  const updateLeaveSettingsMutation = useUpdateLeaveSettingsMutation();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<LeaveSettings>({
    resolver: yupResolver(leaveSettingsSchema),
    defaultValues: { defaultAnnualQuota: 12 },
  });

  useEffect(() => {
    if (leaveSettingsQuery.data) {
      reset(leaveSettingsQuery.data);
    }
  }, [leaveSettingsQuery.data, reset]);

  const onSubmit: SubmitHandler<LeaveSettings> = (values) => {
    updateLeaveSettingsMutation.mutate(values);
  };

  return (
    <div className="space-y-7">
      <header>
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-brand-active">
          Administration
        </p>
        <h1 className="mt-2 text-3xl font-semibold text-slate-950">Settings</h1>
        <p className="mt-2 text-sm text-slate-600">
          Manage default leave settings for employee accounts.
        </p>
      </header>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <h2 className="text-lg font-semibold text-slate-950">
          Default quota for new accounts
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          This annual quota is assigned to newly created employee accounts,
          whether created here or through registration. Existing balances are
          not changed.
        </p>
        {leaveSettingsQuery.isLoading ? (
          <p className="mt-4 text-sm text-slate-600" role="status">
            Loading leave settings…
          </p>
        ) : leaveSettingsQuery.isError ? (
          <p className="mt-4 text-sm text-red-700" role="alert">
            {leaveSettingsQuery.error.message}
          </p>
        ) : (
          <form
            className="mt-5 flex flex-wrap items-end gap-4"
            noValidate
            onSubmit={(event) => {
              void handleSubmit(onSubmit)(event);
            }}
          >
            <div>
              <label
                className="mb-1.5 block text-sm font-medium text-slate-700"
                htmlFor="defaultAnnualQuota"
              >
                Annual quota (days)
              </label>
              <input
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-brand-primary focus:ring-4 focus:ring-brand-primary/10"
                id="defaultAnnualQuota"
                max="366"
                min="0"
                step="0.5"
                type="number"
                {...register('defaultAnnualQuota', { valueAsNumber: true })}
                aria-invalid={Boolean(errors.defaultAnnualQuota)}
              />
              {errors.defaultAnnualQuota && (
                <p className="mt-1 text-sm text-red-600">
                  {errors.defaultAnnualQuota.message}
                </p>
              )}
            </div>
            <Button
              htmlType="submit"
              loading={updateLeaveSettingsMutation.isPending}
              type="primary"
            >
              Save default quota
            </Button>
            {updateLeaveSettingsMutation.isError && (
              <p className="text-sm text-red-700" role="alert">
                {updateLeaveSettingsMutation.error.message}
              </p>
            )}
            {updateLeaveSettingsMutation.isSuccess && (
              <p className="text-sm text-emerald-700" role="status">
                Default quota updated for new accounts.
              </p>
            )}
          </form>
        )}
      </section>
    </div>
  );
}
