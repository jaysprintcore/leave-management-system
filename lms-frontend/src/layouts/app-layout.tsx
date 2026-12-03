import { NavLink, Outlet } from 'react-router-dom';

import Header from '@/components/ui/header/header';
import { useCurrentUserQuery } from '@/features/login/hooks/use-current-user-query';

const employeeNavigation = [
  { label: 'Dashboard', to: '/' },
  { label: 'My leave', to: '/leave-requests' },
  { label: 'Apply for leave', to: '/leave-requests/new' },
  { label: 'Balances', to: '/balances' },
  { label: 'Holidays', to: '/holidays' },
];

const adminNavigation = [
  { label: 'Dashboard', to: '/admin' },
  { label: 'Employees', to: '/admin/users' },
  { label: 'Leave approvals', to: '/admin/approvals' },
  { label: 'Balances', to: '/balances' },
  { label: 'Holidays', to: '/holidays' },
];

export default function AppLayout() {
  const { data: user } = useCurrentUserQuery();
  const isAdmin = user?.role === 'ADMIN';
  const navigation = isAdmin ? adminNavigation : employeeNavigation;

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <Header />
      <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-6 sm:px-6 lg:flex-row lg:gap-8 lg:px-8">
        <nav
          aria-label="Main navigation"
          className="mb-5 flex w-full gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-2 lg:hidden"
        >
          {navigation.map((item) => (
            <NavLink
              className={({ isActive }) =>
                `shrink-0 rounded-lg px-3 py-2 text-sm font-medium ${
                  isActive
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-600 hover:bg-slate-50'
                }`
              }
              end
              key={item.to}
              to={item.to}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <aside className="hidden w-56 shrink-0 lg:block">
          <nav
            aria-label="Main navigation"
            className="sticky top-6 space-y-1 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm"
          >
            {navigation.map((item) => (
              <NavLink
                className={({ isActive }) =>
                  `block rounded-xl px-4 py-3 text-sm font-medium transition ${
                    isActive
                      ? 'bg-teal-50 text-teal-800'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-950'
                  }`
                }
                end
                key={item.to}
                to={item.to}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          <p className="px-3 pt-4 text-xs leading-5 text-slate-500">
            {isAdmin
              ? 'Admin actions will be enabled as backend APIs become available.'
              : 'Leave workflows will be enabled as backend APIs become available.'}
          </p>
        </aside>
        <main className="min-w-0 flex-1">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
