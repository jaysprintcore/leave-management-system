import { Link, Navigate } from 'react-router-dom';

import { useCurrentUserQuery } from '@/features/login/hooks/use-current-user-query';

const workflowCards = [
  {
    title: 'Leave requests',
    description: 'View and track your leave applications.',
    to: '/leave-requests',
  },
  {
    title: 'Leave balance',
    description: 'Check your annual entitlement and available days.',
    to: '/balances',
  },
  {
    title: 'Holiday calendar',
    description: 'See holidays used in working-day calculations.',
    to: '/holidays',
  },
];

export default function DashboardPage() {
  const { data: user, error, isLoading } = useCurrentUserQuery();

  if (user?.role === 'ADMIN') {
    return <Navigate replace to="/admin" />;
  }

  return (
    <div className="space-y-7">
      <section className="rounded-2xl bg-slate-900 p-7 text-white sm:p-9">
        <p className="text-sm font-medium text-teal-300">Employee workspace</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
          {isLoading
            ? 'Loading your profile…'
            : `Welcome${user ? `, ${user.fullName}` : ''}`}
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300">
          Your leave-management workspace. Authentication and your profile are
          connected to the backend; leave workflows will appear here when their
          APIs are available.
        </p>
        {user && (
          <p className="mt-5 text-sm text-slate-300">
            Signed in as{' '}
            <span className="font-medium text-white">{user.email}</span>
          </p>
        )}
        {error && (
          <p
            className="mt-5 rounded-lg border border-red-300/30 bg-red-950/40 px-4 py-3 text-sm text-red-100"
            role="alert"
          >
            {error.message}
          </p>
        )}
      </section>

      <section>
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-slate-950">Your leave</h2>
          <p className="mt-1 text-sm text-slate-600">
            These sections are ready to connect once the matching API endpoints
            are implemented.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {workflowCards.map((card) => (
            <Link
              className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md"
              key={card.title}
              to={card.to}
            >
              <p className="font-semibold text-slate-950 group-hover:text-teal-800">
                {card.title}
              </p>
              <p className="mt-2 min-h-12 text-sm leading-6 text-slate-600">
                {card.description}
              </p>
              <span className="mt-4 inline-flex rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800">
                Backend API pending
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
