import { Alert, Card, Empty, Spin } from 'antd';
import dayjs from 'dayjs';
import { Link, Navigate } from 'react-router-dom';

import { useUpcomingHolidaysQuery } from '@/features/holiday/hooks/use-holidays';
import { useCurrentUserQuery } from '@/features/login/hooks/use-current-user-query';

const workflowCards = [
  {
    title: 'Leave requests',
    description: 'View and track your leave applications.',
    to: '/leave-requests',
    available: true,
  },
  {
    title: 'Apply for leave',
    description: 'Submit a leave request for approval.',
    to: '/leave-requests/new',
    available: true,
  },
  {
    title: 'Leave balance',
    description: 'Check your annual entitlement and available days.',
    to: '/balances',
    available: true,
  },
  {
    title: 'Holiday calendar',
    description: 'Browse holidays and see their impact on leave planning.',
    to: '/holidays',
    available: true,
  },
];

export default function DashboardPage() {
  const { data: user, error, isLoading } = useCurrentUserQuery();
  const upcomingHolidaysQuery = useUpcomingHolidaysQuery(5);
  const upcomingHolidays = upcomingHolidaysQuery.data ?? [];

  if (user?.role === 'ADMIN') {
    return <Navigate replace to="/admin" />;
  }

  return (
    <div className="space-y-7">
      <section className="rounded-2xl bg-brand-active p-7 text-white sm:p-9">
        <p className="text-sm font-medium text-brand-subtle">
          Employee workspace
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
          {isLoading
            ? 'Loading your profile…'
            : `Welcome${user ? `, ${user.fullName}` : ''}`}
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-sky-50">
          Submit leave, check your yearly balance, and follow request decisions
          from your employee workspace.
        </p>
        {user && (
          <p className="mt-5 text-sm text-sky-50">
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
            Your requests and balance are connected to the leave API.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {workflowCards.map((card) => (
            <Link
              className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-brand-border hover:shadow-md"
              key={card.title}
              to={card.to}
            >
              <p className="font-semibold text-slate-950 group-hover:text-brand-active">
                {card.title}
              </p>
              <p className="mt-2 min-h-12 text-sm leading-6 text-slate-600">
                {card.description}
              </p>
              <span
                className={`mt-4 inline-flex rounded-full px-3 py-1 text-xs font-medium ${
                  card.available
                    ? 'bg-emerald-50 text-emerald-800'
                    : 'bg-amber-50 text-amber-800'
                }`}
              >
                {card.available ? 'Available' : 'Backend API pending'}
              </span>
            </Link>
          ))}
        </div>
      </section>

      <Card
        title="Upcoming holidays"
        extra={
          <Link className="text-sm font-medium text-brand-active" to="/holidays">
            View calendar
          </Link>
        }
      >
        {upcomingHolidaysQuery.isLoading ? (
          <div className="py-5 text-center">
            <Spin />
          </div>
        ) : upcomingHolidaysQuery.isError ? (
          <Alert message={upcomingHolidaysQuery.error.message} type="error" />
        ) : upcomingHolidays.length === 0 ? (
          <Empty
            description="There are no upcoming holidays yet."
            image={Empty.PRESENTED_IMAGE_SIMPLE}
          />
        ) : (
          <ul className="divide-y divide-slate-100">
            {upcomingHolidays.map(holiday => (
              <li
                className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
                key={holiday.id}
              >
                <span className="font-medium text-slate-900">{holiday.name}</span>
                <time
                  className="shrink-0 text-sm text-slate-500"
                  dateTime={holiday.date}
                >
                  {dayjs(holiday.date).format('ddd, D MMM')}
                </time>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
