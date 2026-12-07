import { Button } from 'antd';
import { useFormik } from 'formik';

import {
  useLeaveSettingsQuery,
  useUpdateLeaveSettingsMutation,
} from '@/features/admin/hooks/use-leave-settings';
import { type LeaveSettings } from '@/features/admin/types/admin';
import { leaveSettingsSchema } from '@/features/admin/validation/leave-settings-schema';
import { useAntdMessage } from '@/hooks/use-antd-message';

export default function AdminSettingsPage() {
  const leaveSettingsQuery = useLeaveSettingsQuery();
  const updateLeaveSettingsMutation = useUpdateLeaveSettingsMutation();
  const message = useAntdMessage();
  const formik = useFormik<LeaveSettings>({
    enableReinitialize: true,
    initialValues: leaveSettingsQuery.data ?? { defaultAnnualQuota: 12 },
    validationSchema: leaveSettingsSchema,
    onSubmit: (values, { setSubmitting }) => {
      updateLeaveSettingsMutation.mutate(values, {
        onSuccess: () => {
          void message.success('Default quota updated for new accounts.');
        },
        onError: (error) => {
          void message.error(error.message);
        },
        onSettled: () => setSubmitting(false),
      });
    },
  });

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
            onSubmit={formik.handleSubmit}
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
                name="defaultAnnualQuota"
                onBlur={formik.handleBlur}
                onChange={(event) => {
                  const value = event.currentTarget.value;
                  void formik.setFieldValue(
                    'defaultAnnualQuota',
                    value === '' ? Number.NaN : Number(value)
                  );
                }}
                step="0.5"
                type="number"
                value={
                  Number.isNaN(formik.values.defaultAnnualQuota)
                    ? ''
                    : formik.values.defaultAnnualQuota
                }
                aria-invalid={Boolean(
                  formik.touched.defaultAnnualQuota &&
                    formik.errors.defaultAnnualQuota
                )}
              />
              {formik.touched.defaultAnnualQuota &&
                formik.errors.defaultAnnualQuota && (
                  <p className="mt-1 text-sm text-red-600">
                    {formik.errors.defaultAnnualQuota}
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
          </form>
        )}
      </section>
    </div>
  );
}
