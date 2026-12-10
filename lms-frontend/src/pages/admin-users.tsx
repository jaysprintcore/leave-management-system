import { DeleteOutlined, EyeOutlined, PlusOutlined } from '@ant-design/icons';
import {
  Avatar,
  Button,
  Modal,
  Popconfirm,
  Select,
  Space,
  Switch,
  Tooltip,
} from 'antd';
import type { TableColumnsType } from 'antd';
import { useFormik } from 'formik';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { CommonPagination } from '@/components/common/common-pagination';
import { DynamicTable } from '@/components/common/dynamic-table';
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

  const columns: TableColumnsType<Employee> = [
    {
      title: 'Name',
      dataIndex: 'fullName',
      key: 'fullName',
      render: (_value, employee) => (
        <span className="inline-flex items-center gap-2 font-medium text-slate-900">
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
      ),
    },
    { title: 'Email', dataIndex: 'email', key: 'email' },
    {
      title: 'Position',
      dataIndex: 'position',
      key: 'position',
      render: (position: Employee['position']) => position || 'Not set',
    },
    {
      title: 'Experience',
      dataIndex: 'experienceCategory',
      key: 'experienceCategory',
      render: (category: Employee['experienceCategory']) =>
        getExperienceCategoryLabel(category),
    },
    {
      title: 'Role',
      dataIndex: 'role',
      key: 'role',
      render: (employeeRole: Employee['role']) =>
        employeeRole === 'ADMIN' ? 'Administrator' : 'Employee',
    },
    {
      title: 'Created',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (createdAt: string) => formatCreatedAt(createdAt),
    },
    {
      title: 'Status',
      dataIndex: 'isActive',
      key: 'isActive',
      render: (active: boolean) => (
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${
            active
              ? 'bg-emerald-50 text-emerald-800'
              : 'bg-slate-100 text-slate-600'
          }`}
        >
          {active ? 'Active' : 'Inactive'}
        </span>
      ),
    },
    {
      title: 'Action',
      key: 'action',
      align: 'right',
      render: (_value, employee) =>
        employee.role === 'USER' ? (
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
                loading={
                  updateStatusMutation.isPending &&
                  updateStatusMutation.variables?.id === employee.id
                }
                onChange={(active) =>
                  updateStatusMutation.mutate({
                    id: employee.id,
                    isActive: active,
                  })
                }
                size="small"
              />
            </Tooltip>
            <Popconfirm
              cancelText="Keep employee"
              description="This will soft-delete the account. Historical records will be retained."
              okButtonProps={{
                danger: true,
                loading:
                  deleteMutation.isPending &&
                  deleteMutation.variables === employee.id,
              }}
              okText="Delete employee"
              onConfirm={() => deleteMutation.mutate(employee.id)}
              title={`Delete ${employee.fullName}?`}
            >
              <Tooltip title="Delete employee">
                <Button
                  aria-label={`Delete ${employee.fullName}`}
                  danger
                  icon={<DeleteOutlined />}
                  loading={
                    deleteMutation.isPending &&
                    deleteMutation.variables === employee.id
                  }
                  size="small"
                  type="text"
                />
              </Tooltip>
            </Popconfirm>
          </Space>
        ) : (
          <span className="text-xs text-slate-500">Protected account</span>
        ),
    },
  ];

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
          <label
            className="inline-flex items-center gap-2 text-sm text-slate-700"
            htmlFor="employee-role-filter"
          >
            Role
            <Select<EmployeeListQuery['role']>
              aria-label="Role filter"
              className="w-36"
              id="employee-role-filter"
              onChange={(value) => changeFilter(() => setRole(value))}
              options={[
                { value: 'USER', label: 'Employee' },
                { value: 'ADMIN', label: 'Admin' },
                { value: 'ALL', label: 'All roles' },
              ]}
              value={role}
            />
          </label>
          <label
            className="inline-flex items-center gap-2 text-sm text-slate-700"
            htmlFor="employee-status-filter"
          >
            Status
            <Select
              aria-label="Status filter"
              className="w-36"
              id="employee-status-filter"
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
        <DynamicTable
          columns={columns}
          data={employeesQuery.data?.data ?? []}
          emptyText="No accounts match these filters."
          error={
            employeesQuery.isError ? employeesQuery.error.message : undefined
          }
          loading={employeesQuery.isLoading}
          onRetry={() => {
            void employeesQuery.refetch();
          }}
          pagination={
            employeesQuery.data
              ? CommonPagination({
                  current: page,
                  pageSize: limit,
                  total: employeesQuery.data.pagination.total,
                  pageSizeOptions: [5, 10, 20, 50, 100],
                  showQuickJumper: false,
                  showTotal: (total) => `${total} accounts`,
                  onChange: (nextPage, nextLimit) => {
                    setLimit(nextLimit);
                    setPage(nextLimit === limit ? nextPage : 1);
                  },
                })
              : false
          }
          rowKey="id"
        />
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
