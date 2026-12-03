import { yupResolver } from '@hookform/resolvers/yup';
import { Button, Popconfirm } from 'antd';
import { type SubmitHandler, useForm } from 'react-hook-form';

import {
  useCreateEmployeeMutation,
  useDeactivateEmployeeMutation,
  useEmployeesQuery,
} from '@/features/admin/hooks/use-employees';
import {
  type CreateEmployeeInput,
  type Employee,
} from '@/features/admin/types/admin';
import { createEmployeeSchema } from '@/features/admin/validation/create-employee-schema';

function formatCreatedAt(value: string): string {
  return new Date(value).toLocaleDateString();
}

function EmployeeRow({
  employee,
  onDeactivate,
  isDeactivating,
}: {
  employee: Employee;
  onDeactivate: (id: string) => void;
  isDeactivating: boolean;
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
          description="Their account will be deactivated. Historical records will be retained."
          okButtonProps={{ danger: true, loading: isDeactivating }}
          okText="Deactivate"
          onConfirm={() => onDeactivate(employee.id)}
          title={`Deactivate ${employee.fullName}?`}
        >
          <Button danger loading={isDeactivating} size="small">
            Deactivate
          </Button>
        </Popconfirm>
      </td>
    </tr>
  );
}

export default function AdminUsersPage() {
  const employeesQuery = useEmployeesQuery();
  const createMutation = useCreateEmployeeMutation();
  const deactivateMutation = useDeactivateEmployeeMutation();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateEmployeeInput>({
    resolver: yupResolver(createEmployeeSchema),
    defaultValues: { totalDays: 12 },
  });

  const onSubmit: SubmitHandler<CreateEmployeeInput> = (values) => {
    createMutation.mutate(values, {
      onSuccess: () => reset({ totalDays: 12 }),
    });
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
          current year. Deactivation is soft-delete; historical records remain.
        </p>
      </header>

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
                    isDeactivating={
                      deactivateMutation.isPending &&
                      deactivateMutation.variables === employee.id
                    }
                    key={employee.id}
                    onDeactivate={(id) => deactivateMutation.mutate(id)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
        {deactivateMutation.isError && (
          <p
            className="border-t border-slate-100 px-5 py-3 text-sm text-red-700"
            role="alert"
          >
            {deactivateMutation.error.message}
          </p>
        )}
      </section>
    </div>
  );
}
