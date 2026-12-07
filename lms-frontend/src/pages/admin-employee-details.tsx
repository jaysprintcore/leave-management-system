import { Link, useParams } from 'react-router-dom';

import { useEmployeeDetailsQuery } from '@/features/admin/hooks/use-employee-details';

function formatBalance(value: number): string {
  return value.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

export default function AdminEmployeeDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const employeeQuery = useEmployeeDetailsQuery(id);
  const balance = employeeQuery.data?.balance;
  const balanceMetrics: { label: string; value: number }[] = balance
    ? [
        { label: 'Yearly quota', value: balance.quota },
        { label: 'Opening balance', value: balance.openingBalance },
        { label: 'Used', value: balance.used },
        { label: 'Pending', value: balance.pending },
        { label: 'Available', value: balance.available },
      ]
    : [];

  return (
    <div className="space-y-6">
      <Link
        className="inline-flex text-sm font-medium text-brand-active hover:text-brand-active"
        to="/admin/users"
      >
        Back to employee accounts
      </Link>

      {employeeQuery.isLoading ? (
        <p
          className="rounded-xl bg-white p-6 text-sm text-slate-600"
          role="status"
        >
          Loading employee details…
        </p>
      ) : employeeQuery.isError ? (
        <p
          className="rounded-xl bg-white p-6 text-sm text-red-700"
          role="alert"
        >
          {employeeQuery.error.message}
        </p>
      ) : employeeQuery.data ? (
        <>
          <header className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-brand-active">
              Employee details
            </p>
            <h1 className="mt-2 text-3xl font-semibold text-slate-950">
              {employeeQuery.data.employee.fullName}
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              {employeeQuery.data.employee.email}
            </p>
            <span
              className={`mt-4 inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                employeeQuery.data.employee.isActive
                  ? 'bg-emerald-50 text-emerald-800'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {employeeQuery.data.employee.isActive ? 'Active' : 'Inactive'}
            </span>
          </header>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-950">
              Leave balance
              {balance && ` · ${balance.year}`}
            </h2>
            {balance ? (
              <dl className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                {balanceMetrics.map(({ label, value }) => (
                  <div className="rounded-xl bg-slate-50 p-4" key={label}>
                    <dt className="text-sm text-slate-600">{label}</dt>
                    <dd className="mt-2 text-2xl font-semibold text-slate-950">
                      {formatBalance(value)} days
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="mt-4 text-sm text-slate-600">
                No leave balance exists for the current year.
              </p>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}
