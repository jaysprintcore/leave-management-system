import { Link } from 'react-router-dom';

import { useCurrentUserQuery } from '@/features/login/hooks/use-current-user-query';

const adminActions = [
  {
    title: 'Manage employees',
    description:
      'Create employee accounts, configure the default registration quota, and soft-delete employee accounts.',
    to: '/admin/users',
  },
  {
    title: 'Leave approvals',
    description: 'Review pending leave requests and approve or reject them.',
    to: '/admin/approvals',
  },
];

export default function AdminDashboardPage() {
  const { data: user } = useCurrentUserQuery();

  return (
    <div className="space-y-7">
      <section className="rounded-2xl bg-slate-900 p-7 text-white sm:p-9">
        <p className="text-sm font-medium text-teal-300">
          Administrator workspace
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
          Welcome{user ? `, ${user.fullName}` : ''}
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300">
          Manage employee access and review leave decisions. These controls are
          visible only to accounts identified as administrators by the profile
          API.
        </p>
      </section>

      <section>
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-slate-950">Admin tools</h2>
          <p className="mt-1 text-sm text-slate-600">
            Create employee accounts, set the default registration quota, and
            process pending leave requests.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {adminActions.map((action) => (
            <Link
              className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md"
              key={action.title}
              to={action.to}
            >
              <p className="font-semibold text-slate-950 group-hover:text-teal-800">
                {action.title}
              </p>
              <p className="mt-2 min-h-12 text-sm leading-6 text-slate-600">
                {action.description}
              </p>
              <span className="mt-4 inline-flex rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800">
                Available
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
