import { NavLink, Outlet } from 'react-router-dom';
import { useState } from 'react';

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
  // { label: 'Balances', to: '/balances' },
  { label: 'Holidays', to: '/holidays' },
  { label: 'Settings', to: '/admin/settings' },
];

export default function AppLayout() {
  const { data: user } = useCurrentUserQuery();
  const [navigationOpen, setNavigationOpen] = useState(true);
  const isAdmin = user?.role === 'ADMIN';
  const navigation = isAdmin ? adminNavigation : employeeNavigation;
  const handleNavigationSelection = () => {
    if (window.matchMedia('(max-width: 1023px)').matches) {
      setNavigationOpen(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Header
        navigationOpen={navigationOpen}
        onToggleNavigation={() => setNavigationOpen((isOpen) => !isOpen)}
      />
      <div className="flex min-h-[calc(100vh-4rem)] flex-col lg:flex-row">
        {navigationOpen && (
          <aside className="min-h-[calc(100vh-4rem)] w-full shrink-0 bg-white px-4 py-5 lg:w-56 lg:border-r lg:border-slate-200">
            <nav aria-label="Main navigation" className="space-y-1">
              {navigation.map((item) => (
                <NavLink
                  className={({ isActive }) =>
                    `block rounded-xl px-4 py-3 text-sm font-medium transition ${
                      isActive
                        ? 'bg-brand-subtle text-brand-active'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-950'
                    }`
                  }
                  end
                  key={item.to}
                  onClick={handleNavigationSelection}
                  to={item.to}
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
            <p className="mt-4 px-3 text-xs leading-5 text-slate-500">
              {isAdmin
                ? 'Manage employees and review leave requests.'
                : 'Submit and track your leave requests.'}
            </p>
          </aside>
        )}
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
