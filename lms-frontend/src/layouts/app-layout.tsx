import { NavLink, Outlet } from 'react-router-dom';
import { useEffect, useState } from 'react';

import Header from '@/components/ui/header/header';
import AuthSuccessNotice from '@/features/login/components/auth-success-notice';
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
  const [navigationOpen, setNavigationOpen] = useState(() =>
    window.matchMedia('(min-width: 1024px)').matches
  );
  const isAdmin = user?.role === 'ADMIN';
  const navigation = isAdmin ? adminNavigation : employeeNavigation;

  useEffect(() => {
    const desktopQuery = window.matchMedia('(min-width: 1024px)');
    const updateNavigation = (event: MediaQueryListEvent) => {
      setNavigationOpen(event.matches);
    };

    desktopQuery.addEventListener('change', updateNavigation);
    return () => desktopQuery.removeEventListener('change', updateNavigation);
  }, []);

  const handleNavigationSelection = () => {
    if (window.matchMedia('(max-width: 1023px)').matches) {
      setNavigationOpen(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <AuthSuccessNotice />
      <Header
        navigationOpen={navigationOpen}
        onToggleNavigation={() => setNavigationOpen((isOpen) => !isOpen)}
      />
      <div className="relative flex min-h-[calc(100vh-4rem)] flex-col lg:flex-row">
        {navigationOpen && (
          <button
            aria-label="Close navigation"
            className="fixed inset-x-0 bottom-0 top-16 z-20 bg-slate-950/40 lg:hidden"
            onClick={() => setNavigationOpen(false)}
            type="button"
          />
        )}
        <aside
          aria-hidden={!navigationOpen}
          className={`fixed bottom-0 left-0 top-16 z-30 w-72 max-w-[85vw] transform overflow-y-auto bg-white px-4 py-5 shadow-xl transition-transform duration-200 ease-out motion-reduce:transition-none lg:static lg:z-auto lg:min-h-[calc(100vh-4rem)] lg:w-56 lg:max-w-none lg:shrink-0 lg:translate-x-0 lg:overflow-visible lg:border-r lg:border-slate-200 lg:shadow-none ${
            navigationOpen ? 'translate-x-0' : '-translate-x-full lg:hidden'
          }`}
          inert={!navigationOpen}
        >
          <nav aria-label="Main navigation" className="space-y-1">
            {navigation.map((item) => (
              <NavLink
                className={({ isActive }) =>
                  `block rounded-xl px-4 py-3 text-sm font-medium transition ${
                    isActive
                      ? '!bg-brand-subtle text-brand-active'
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
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
