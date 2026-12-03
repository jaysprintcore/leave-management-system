import { yupResolver } from '@hookform/resolvers/yup';
import { Button, Popconfirm } from 'antd';
import { useEffect } from 'react';
import { type SubmitHandler, useForm } from 'react-hook-form';

import {
  useCreateEmployeeMutation,
  useDeleteEmployeeMutation,
  useEmployeesQuery,
} from '@/features/admin/hooks/use-employees';
import {
  useLeaveSettingsQuery,
  useUpdateLeaveSettingsMutation,
} from '@/features/admin/hooks/use-leave-settings';
import {
  type CreateEmployeeInput,
  type Employee,
  type LeaveSettings,
} from '@/features/admin/types/admin';
import { createEmployeeSchema } from '@/features/admin/validation/create-employee-schema';
import { leaveSettingsSchema } from '@/features/admin/validation/leave-settings-schema';

function formatCreatedAt(value: string): string {
  return new Date(value).toLocaleDateString();
}

function EmployeeRow({
  employee,
  onDelete,
  isDeleting,
}: {
  employee: Employee;
  onDelete: (id: string) => void;
  isDeleting: boolean;
}) {
  return (
    <tr className="border-t border-slate-100">
      <td className="px-4 py-3 font-medium text-slate-900">
        {employee.fullName}
      </td>
      <td className="px-4 py-3 text-slate-600">{employee.email}</td>
      <td className="px-4 py-3 text-slate-600">
        {formatCreatedAt(employee.createdAt)}
      </td>
      <td className="px-4 py-3 text-right">
        <Popconfirm
          cancelText="Keep employee"
          description="Their account will be soft-deleted and they will no longer be able to sign in. Historical records will be retained."
          okButtonProps={{ danger: true, loading: isDeleting }}
          okText="Delete employee"
          onConfirm={() => onDelete(employee.id)}
          title={`Delete ${employee.fullName}?`}
        >
          <Button danger loading={isDeleting} size="small">
            Delete
          </Button>
        </Popconfirm>
      </td>
    </tr>
  );
}

export default function AdminUsersPage() {
  const employeesQuery = useEmployeesQuery();
  const createMutation = useCreateEmployeeMutation();
  const deleteMutation = useDeleteEmployeeMutation();
  const leaveSettingsQuery = useLeaveSettingsQuery();
  const updateLeaveSettingsMutation = useUpdateLeaveSettingsMutation();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateEmployeeInput>({
    resolver: yupResolver(createEmployeeSchema),
    defaultValues: { totalDays: 12 },
  });
  const {
    register: registerSettings,
    handleSubmit: handleSettingsSubmit,
    reset: resetSettings,
    formState: { errors: settingsErrors },
  } = useForm<LeaveSettings>({
    resolver: yupResolver(leaveSettingsSchema),
    defaultValues: { defaultAnnualQuota: 12 },
  });

  useEffect(() => {
    if (leaveSettingsQuery.data) {
      resetSettings(leaveSettingsQuery.data);
    }
  }, [leaveSettingsQuery.data, resetSettings]);

  const onSubmit: SubmitHandler<CreateEmployeeInput> = (values) => {
    createMutation.mutate(values, {
      onSuccess: () => reset({ totalDays: 12 }),
    });
  };

  const onSettingsSubmit: SubmitHandler<LeaveSettings> = (values) => {
    updateLeaveSettingsMutation.mutate(values);
  };

  return (
    <div className="space-y-7">
      <header>
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-teal-700">
          Administration
        </p>
        <h1 className="mt-2 text-3xl font-semibold text-slate-950">
          Employee accounts
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          New accounts are created as employees with an initial quota for the
          current year. Deletion is a soft delete; historical records remain.
        </p>
      </header>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <h2 className="text-lg font-semibold text-slate-950">
          Default quota for new registrations
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          This annual quota is assigned to users who register themselves. It
          affects new registrations only; existing employee balances are not
          changed.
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
              void handleSettingsSubmit(onSettingsSubmit)(event);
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
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-teal-600 focus:ring-4 focus:ring-teal-600/10"
                id="defaultAnnualQuota"
                max="366"
                min="0"
                step="0.5"
                type="number"
                {...registerSettings('defaultAnnualQuota', {
                  valueAsNumber: true,
                })}
                aria-invalid={Boolean(settingsErrors.defaultAnnualQuota)}
              />
              {settingsErrors.defaultAnnualQuota && (
                <p className="mt-1 text-sm text-red-600">
                  {settingsErrors.defaultAnnualQuota.message}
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
                Default quota updated for new registrations.
              </p>
            )}
          </form>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <h2 className="text-lg font-semibold text-slate-950">
          Create employee
        </h2>
        <form
          className="mt-5 grid gap-4 md:grid-cols-2"
          noValidate
          onSubmit={(event) => {
            void handleSubmit(onSubmit)(event);
          }}
        >
          <div>
            <label
              className="mb-1.5 block text-sm font-medium text-slate-700"
              htmlFor="fullName"
            >
              Full name
            </label>
            <input
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-teal-600 focus:ring-4 focus:ring-teal-600/10"
              id="fullName"
              {...register('fullName')}
              aria-invalid={Boolean(errors.fullName)}
            />
            {errors.fullName && (
              <p className="mt-1 text-sm text-red-600">
                {errors.fullName.message}
              </p>
            )}
          </div>
          <div>
            <label
              className="mb-1.5 block text-sm font-medium text-slate-700"
              htmlFor="employee-email"
            >
              Email address
            </label>
            <input
              autoComplete="email"
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-teal-600 focus:ring-4 focus:ring-teal-600/10"
              id="employee-email"
              type="email"
              {...register('email')}
              aria-invalid={Boolean(errors.email)}
            />
            {errors.email && (
              <p className="mt-1 text-sm text-red-600">
                {errors.email.message}
              </p>
            )}
          </div>
          <div>
            <label
              className="mb-1.5 block text-sm font-medium text-slate-700"
              htmlFor="employee-password"
            >
              Initial password
            </label>
            <input
              autoComplete="new-password"
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-teal-600 focus:ring-4 focus:ring-teal-600/10"
              id="employee-password"
              type="password"
              {...register('password')}
              aria-invalid={Boolean(errors.password)}
            />
            {errors.password && (
              <p className="mt-1 text-sm text-red-600">
                {errors.password.message}
              </p>
            )}
          </div>
          <div>
            <label
              className="mb-1.5 block text-sm font-medium text-slate-700"
              htmlFor="totalDays"
            >
              Initial yearly quota
            </label>
            <input
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-teal-600 focus:ring-4 focus:ring-teal-600/10"
              id="totalDays"
              max="366"
              min="0"
              step="0.5"
              type="number"
              {...register('totalDays', { valueAsNumber: true })}
              aria-invalid={Boolean(errors.totalDays)}
            />
            {errors.totalDays && (
              <p className="mt-1 text-sm text-red-600">
                {errors.totalDays.message}
              </p>
            )}
          </div>
          {createMutation.isError && (
            <p className="text-sm text-red-700 md:col-span-2" role="alert">
              {createMutation.error.message}
            </p>
          )}
          {createMutation.isSuccess && (
            <p className="text-sm text-emerald-700 md:col-span-2" role="status">
              Employee created and initial balance established.
            </p>
          )}
          <div className="md:col-span-2">
            <Button
              htmlType="submit"
              loading={createMutation.isPending}
              type="primary"
            >
              Create employee
            </Button>
          </div>
        </form>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4 sm:px-7">
          <h2 className="font-semibold text-slate-950">Active employees</h2>
        </div>
        {employeesQuery.isLoading ? (
          <p className="p-6 text-sm text-slate-600" role="status">
            Loading employees…
          </p>
        ) : employeesQuery.isError ? (
          <p className="p-6 text-sm text-red-700" role="alert">
            {employeesQuery.error.message}
          </p>
        ) : !employeesQuery.data || employeesQuery.data.length === 0 ? (
          <p className="p-6 text-sm text-slate-600">
            No active employee accounts yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Name</th>
                  <th className="px-4 py-3 font-semibold">Email</th>
                  <th className="px-4 py-3 font-semibold">Created</th>
                  <th className="px-4 py-3 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody>
                {employeesQuery.data.map((employee) => (
                  <EmployeeRow
                    employee={employee}
                    isDeleting={
                      deleteMutation.isPending &&
                      deleteMutation.variables === employee.id
                    }
                    key={employee.id}
                    onDelete={(id) => deleteMutation.mutate(id)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
        {deleteMutation.isError && (
          <p
            className="border-t border-slate-100 px-5 py-3 text-sm text-red-700"
            role="alert"
          >
            {deleteMutation.error.message}
          </p>
        )}
      </section>
    </div>
  );
}
