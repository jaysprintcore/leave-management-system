import { yupResolver } from '@hookform/resolvers/yup';
import { DeleteOutlined, EyeOutlined } from '@ant-design/icons';
import { Button, Pagination, Popconfirm, Space, Switch, Tooltip } from 'antd';
import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { type SubmitHandler, useForm } from 'react-hook-form';

import {
  useCreateEmployeeMutation,
  useDeleteEmployeeMutation,
  useEmployeesQuery,
  useUpdateEmployeeStatusMutation,
} from '@/features/admin/hooks/use-employees';
import {
  useLeaveSettingsQuery,
  useUpdateLeaveSettingsMutation,
} from '@/features/admin/hooks/use-leave-settings';
import {
  type CreateEmployeeInput,
  type Employee,
  type EmployeeListQuery,
  type EmployeeListSort,
  type LeaveSettings,
} from '@/features/admin/types/admin';
import { createEmployeeSchema } from '@/features/admin/validation/create-employee-schema';
import { leaveSettingsSchema } from '@/features/admin/validation/leave-settings-schema';

function formatCreatedAt(value: string): string {
  return new Date(value).toLocaleDateString();
}

function EmployeeRow({
  employee,
  onStatusChange,
  onDelete,
  isUpdatingStatus,
  isDeleting,
}: {
  employee: Employee;
  onStatusChange: (id: string, isActive: boolean) => void;
  onDelete: (id: string) => void;
  isUpdatingStatus: boolean;
  isDeleting: boolean;
}) {
  return (
    <tr className="border-t border-slate-100">
      <td className="px-4 py-3 font-medium text-slate-900">
        {employee.fullName}
      </td>
      <td className="px-4 py-3 text-slate-600">{employee.email}</td>
      <td className="px-4 py-3 text-slate-600">
        {employee.role === 'ADMIN' ? 'Administrator' : 'Employee'}
      </td>
      <td className="px-4 py-3 text-slate-600">
        {formatCreatedAt(employee.createdAt)}
      </td>
      <td className="px-4 py-3">
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${
            employee.isActive
              ? 'bg-emerald-50 text-emerald-800'
              : 'bg-slate-100 text-slate-600'
          }`}
        >
          {employee.isActive ? 'Active' : 'Inactive'}
        </span>
      </td>
      <td className="px-4 py-3 text-right">
        {employee.role === 'USER' ? (
          <Space size="small">
            <Tooltip title="View employee details">
              <Link
                aria-label={`View ${employee.fullName}`}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 hover:text-teal-700"
                to={`/admin/users/${employee.id}`}
              >
                <EyeOutlined />
              </Link>
            </Tooltip>
            <Tooltip
              title={
                employee.isActive ? 'Deactivate employee' : 'Activate employee'
              }
            >
              <Switch
                aria-label={`${employee.isActive ? 'Deactivate' : 'Activate'} ${employee.fullName}`}
                checked={employee.isActive}
                loading={isUpdatingStatus}
                onChange={(isActive) => onStatusChange(employee.id, isActive)}
                size="small"
              />
            </Tooltip>
            <Popconfirm
              cancelText="Keep employee"
              description="This will soft-delete the account. Historical records will be retained."
              okButtonProps={{ danger: true, loading: isDeleting }}
              okText="Delete employee"
              onConfirm={() => onDelete(employee.id)}
              title={`Delete ${employee.fullName}?`}
            >
              <Tooltip title="Delete employee">
                <Button
                  aria-label={`Delete ${employee.fullName}`}
                  danger
                  icon={<DeleteOutlined />}
                  loading={isDeleting}
                  size="small"
                  type="text"
                />
              </Tooltip>
            </Popconfirm>
          </Space>
        ) : (
          <span className="text-xs text-slate-500">Protected account</span>
        )}
      </td>
    </tr>
  );
}

export default function AdminUsersPage() {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState('');
  const [isActive, setIsActive] = useState('');
  const [role, setRole] = useState<EmployeeListQuery['role']>('USER');
  const [sort, setSort] = useState<EmployeeListSort>('createdAt');
  const [order, setOrder] = useState<'asc' | 'desc'>('desc');
  const employeeQuery: EmployeeListQuery = {
    page,
    limit,
    search: search.trim() || undefined,
    isActive: isActive === '' ? undefined : isActive === 'true',
    role,
    sort,
    order,
  };
  const employeesQuery = useEmployeesQuery(employeeQuery);
  const createMutation = useCreateEmployeeMutation();
  const deleteMutation = useDeleteEmployeeMutation();
  const updateStatusMutation = useUpdateEmployeeStatusMutation();
  const leaveSettingsQuery = useLeaveSettingsQuery();
  const updateLeaveSettingsMutation = useUpdateLeaveSettingsMutation();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateEmployeeInput>({
    resolver: yupResolver(createEmployeeSchema),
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
      onSuccess: () => reset(),
    });
  };

  const onSettingsSubmit: SubmitHandler<LeaveSettings> = (values) => {
    updateLeaveSettingsMutation.mutate(values);
  };
  const changeFilter = (callback: () => void) => {
    callback();
    setPage(1);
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
          New accounts receive the configured quota for the current year.
          Deletion is a soft delete; historical records remain.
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
                Default quota updated for new accounts.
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
          <h2 className="font-semibold text-slate-950">Employee accounts</h2>
        </div>
        <div className="flex flex-wrap items-end gap-3 border-b border-slate-100 p-4">
          <label className="text-sm text-slate-700">
            Search
            <input
              className="ml-2 rounded-md border border-slate-300 px-2 py-1.5"
              onChange={(event) =>
                changeFilter(() => setSearch(event.target.value))
              }
              placeholder="Name or email"
              type="search"
              value={search}
            />
          </label>
          <label className="text-sm text-slate-700">
            Role
            <select
              className="ml-2 rounded-md border border-slate-300 px-2 py-1.5"
              onChange={(event) =>
                changeFilter(() =>
                  setRole(event.target.value as EmployeeListQuery['role'])
                )
              }
              value={role}
            >
              <option value="USER">Employee</option>
              <option value="ADMIN">Admin</option>
              <option value="ALL">All roles</option>
            </select>
          </label>
          <label className="text-sm text-slate-700">
            Status
            <select
              className="ml-2 rounded-md border border-slate-300 px-2 py-1.5"
              onChange={(event) =>
                changeFilter(() => setIsActive(event.target.value))
              }
              value={isActive}
            >
              <option value="">All statuses</option>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
          </label>
          <label className="text-sm text-slate-700">
            Sort
            <select
              className="ml-2 rounded-md border border-slate-300 px-2 py-1.5"
              onChange={(event) =>
                changeFilter(() =>
                  setSort(event.target.value as EmployeeListSort)
                )
              }
              value={sort}
            >
              <option value="createdAt">Created</option>
              <option value="fullName">Name</option>
              <option value="email">Email</option>
              <option value="isActive">Status</option>
            </select>
          </label>
          <label className="text-sm text-slate-700">
            Order
            <select
              className="ml-2 rounded-md border border-slate-300 px-2 py-1.5"
              onChange={(event) =>
                changeFilter(() =>
                  setOrder(event.target.value as 'asc' | 'desc')
                )
              }
              value={order}
            >
              <option value="desc">Descending</option>
              <option value="asc">Ascending</option>
            </select>
          </label>
        </div>
        {employeesQuery.isLoading ? (
          <p className="p-6 text-sm text-slate-600" role="status">
            Loading employees…
          </p>
        ) : employeesQuery.isError ? (
          <p className="p-6 text-sm text-red-700" role="alert">
            {employeesQuery.error.message}
          </p>
        ) : !employeesQuery.data || employeesQuery.data.data.length === 0 ? (
          <p className="p-6 text-sm text-slate-600">
            No accounts match these filters.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Name</th>
                  <th className="px-4 py-3 font-semibold">Email</th>
                  <th className="px-4 py-3 font-semibold">Role</th>
                  <th className="px-4 py-3 font-semibold">Created</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody>
                {employeesQuery.data.data.map((employee) => (
                  <EmployeeRow
                    employee={employee}
                    isUpdatingStatus={
                      updateStatusMutation.isPending &&
                      updateStatusMutation.variables?.id === employee.id
                    }
                    isDeleting={
                      deleteMutation.isPending &&
                      deleteMutation.variables === employee.id
                    }
                    key={employee.id}
                    onStatusChange={(id, isActive) =>
                      updateStatusMutation.mutate({ id, isActive })
                    }
                    onDelete={(id) => deleteMutation.mutate(id)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
        {employeesQuery.data && (
          <div className="flex justify-end border-t border-slate-100 p-4">
            <Pagination
              current={page}
              pageSize={limit}
              pageSizeOptions={[5, 10, 20, 50, 100]}
              showSizeChanger
              showTotal={(total) => `${total} accounts`}
              total={employeesQuery.data.pagination.total}
              onChange={(nextPage, nextLimit) => {
                setLimit(nextLimit);
                setPage(nextLimit === limit ? nextPage : 1);
              }}
            />
          </div>
        )}
        {updateStatusMutation.isError && (
          <p
            className="border-t border-slate-100 px-5 py-3 text-sm text-red-700"
            role="alert"
          >
            {updateStatusMutation.error.message}
          </p>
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
