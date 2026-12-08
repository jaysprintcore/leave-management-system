import { DeleteOutlined, EyeOutlined, PlusOutlined } from '@ant-design/icons';
import {
  Button,
  Avatar,
  Modal,
  Pagination,
  Popconfirm,
  Select,
  Space,
  Switch,
  Tooltip,
} from 'antd';
import { useFormik } from 'formik';
import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';

import {
  useCreateEmployeeMutation,
  useDeleteEmployeeMutation,
  useEmployeesQuery,
  useUpdateEmployeeStatusMutation,
} from '@/features/admin/hooks/use-employees';
import {
  type CreateEmployeeInput,
  type Employee,
  type EmployeeListQuery,
} from '@/features/admin/types/admin';
import { createEmployeeSchema } from '@/features/admin/validation/create-employee-schema';
import useDebounce from '@/hooks/use-debounce';
import { useAntdMessage } from '@/hooks/use-antd-message';
import {
  getExperienceCategoryLabel,
  getUserInitials,
} from '@/features/profile/types/profile';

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
        <span className="inline-flex items-center gap-2">
          <Avatar
            alt={`${employee.fullName} profile picture`}
            className="bg-brand-subtle text-brand-active"
            size="small"
            src={employee.profilePictureUrl}
          >
            {getUserInitials(employee.fullName)}
          </Avatar>
          {employee.fullName}
        </span>
      </td>
      <td className="px-4 py-3 text-slate-600">{employee.email}</td>
      <td className="px-4 py-3 text-slate-600">
        {employee.position || 'Not set'}
      </td>
      <td className="px-4 py-3 text-slate-600">
        {getExperienceCategoryLabel(employee.experienceCategory)}
      </td>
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
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 hover:text-brand-active"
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
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search.trim(), 300);
  const [appliedSearch, setAppliedSearch] = useState('');
  const [isActive, setIsActive] = useState('');
  const [role, setRole] = useState<EmployeeListQuery['role']>('USER');
  const employeeQuery: EmployeeListQuery = {
    page,
    limit,
    search: appliedSearch || undefined,
    isActive: isActive === '' ? undefined : isActive === 'true',
    role,
  };
  const employeesQuery = useEmployeesQuery(employeeQuery);
  const createMutation = useCreateEmployeeMutation();
  const deleteMutation = useDeleteEmployeeMutation();
  const updateStatusMutation = useUpdateEmployeeStatusMutation();
  const message = useAntdMessage();
  const formik = useFormik<CreateEmployeeInput>({
    initialValues: { fullName: '', email: '', password: '' },
    validationSchema: createEmployeeSchema,
    onSubmit: (values, { resetForm, setSubmitting }) => {
      createMutation.mutate(
        {
          ...values,
          fullName: values.fullName.trim(),
          email: values.email.trim().toLowerCase(),
        },
        {
          onSuccess: () => {
            resetForm();
            void message.success(
              'Employee created and initial balance established.'
            );
          },
          onError: (error) => {
            void message.error(error.message);
          },
          onSettled: () => setSubmitting(false),
        }
      );
    },
  });

  useEffect(() => {
    setAppliedSearch(debouncedSearch);
    setPage(1);
  }, [debouncedSearch]);

  const openCreateModal = () => {
    formik.resetForm();
    createMutation.reset();
    setCreateModalOpen(true);
  };

  const closeCreateModal = () => {
    setCreateModalOpen(false);
    formik.resetForm();
    createMutation.reset();
  };
  const changeFilter = (callback: () => void) => {
    callback();
    setPage(1);
  };

  return (
    <div className="space-y-7">
      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.14em] text-brand-active">
            Administration
          </p>
          <h1 className="mt-2 text-3xl font-semibold text-slate-950">
            Employee accounts
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            New accounts receive the configured quota for the current year.
            Deletion is a soft delete; historical records remain.
          </p>
        </div>
        <Button
          aria-label="Create employee"
          icon={<PlusOutlined />}
          onClick={openCreateModal}
          type="primary"
        />
      </header>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4 sm:px-7">
          <h2 className="font-semibold text-slate-950">Employee accounts</h2>
        </div>
        <div className="flex flex-wrap items-center gap-4 border-b border-slate-100 p-4">
          <label className="inline-flex items-center gap-2 text-sm text-slate-700">
            Search
            <input
              className="rounded-md border border-slate-300 px-2 py-1.5"
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Name or email"
              type="search"
              value={search}
            />
          </label>
          <label className="inline-flex items-center gap-2 text-sm text-slate-700">
            Role
            <Select<EmployeeListQuery['role']>
              aria-label="Role filter"
              className="w-36"
              onChange={(value) => changeFilter(() => setRole(value))}
              options={[
                { value: 'USER', label: 'Employee' },
                { value: 'ADMIN', label: 'Admin' },
                { value: 'ALL', label: 'All roles' },
              ]}
              value={role}
            />
          </label>
          <label className="inline-flex items-center gap-2 text-sm text-slate-700">
            Status
            <Select
              aria-label="Status filter"
              className="w-36"
              onChange={(value: string) =>
                changeFilter(() => setIsActive(value))
              }
              options={[
                { value: '', label: 'All statuses' },
                { value: 'true', label: 'Active' },
                { value: 'false', label: 'Inactive' },
              ]}
              value={isActive}
            />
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
            <table className="w-full min-w-[980px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Name</th>
                  <th className="px-4 py-3 font-semibold">Email</th>
                  <th className="px-4 py-3 font-semibold">Position</th>
                  <th className="px-4 py-3 font-semibold">Experience</th>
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

      <Modal
        confirmLoading={createMutation.isPending}
        okText="Create employee"
        onCancel={closeCreateModal}
        onOk={() => void formik.submitForm()}
        open={createModalOpen}
        title="Create employee"
      >
        <p className="text-sm text-slate-600">
          Create an employee account and establish its initial leave balance.
        </p>
        <form
          className="mt-5 space-y-4"
          id="create-employee-form"
          noValidate
          onSubmit={formik.handleSubmit}
        >
          <div>
            <label
              className="mb-1.5 block text-sm font-medium text-slate-700"
              htmlFor="fullName"
            >
              Full name
            </label>
            <input
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-brand-primary focus:ring-4 focus:ring-brand-primary/10"
              id="fullName"
              name="fullName"
              onBlur={formik.handleBlur}
              onChange={formik.handleChange}
              value={formik.values.fullName}
              aria-invalid={Boolean(
                formik.touched.fullName && formik.errors.fullName
              )}
            />
            {formik.touched.fullName && formik.errors.fullName && (
              <p className="mt-1 text-sm text-red-600">
                {formik.errors.fullName}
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
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-brand-primary focus:ring-4 focus:ring-brand-primary/10"
              id="employee-email"
              type="email"
              name="email"
              onBlur={formik.handleBlur}
              onChange={formik.handleChange}
              value={formik.values.email}
              aria-invalid={Boolean(formik.touched.email && formik.errors.email)}
            />
            {formik.touched.email && formik.errors.email && (
              <p className="mt-1 text-sm text-red-600">
                {formik.errors.email}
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
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-brand-primary focus:ring-4 focus:ring-brand-primary/10"
              id="employee-password"
              type="password"
              name="password"
              onBlur={formik.handleBlur}
              onChange={formik.handleChange}
              value={formik.values.password}
              aria-invalid={Boolean(
                formik.touched.password && formik.errors.password
              )}
            />
            {formik.touched.password && formik.errors.password && (
              <p className="mt-1 text-sm text-red-600">
                {formik.errors.password}
              </p>
            )}
          </div>
        </form>
      </Modal>
    </div>
  );
}
