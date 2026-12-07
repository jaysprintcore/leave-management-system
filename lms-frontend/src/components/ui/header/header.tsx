import { LogoutOutlined, MenuOutlined } from '@ant-design/icons';
import { Avatar, Button } from 'antd';
import { Link, useNavigate } from 'react-router-dom';

import { useCurrentUserQuery } from '@/features/login/hooks/use-current-user-query';
import { useLogout } from '@/features/login/hooks/use-logout';

export default function Header({
  onToggleNavigation,
  navigationOpen,
}: {
  onToggleNavigation: () => void;
  navigationOpen: boolean;
}) {
  const { data: user } = useCurrentUserQuery();
  const logout = useLogout();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    void navigate('/login', { replace: true });
  };

  return (
    <header className="sticky top-0 z-10 border-b border-slate-200 bg-white">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <Button
            aria-expanded={navigationOpen}
            aria-label={navigationOpen ? 'Close navigation' : 'Open navigation'}
            icon={<MenuOutlined />}
            onClick={onToggleNavigation}
            type="text"
          />
          <Link
            aria-label="PeopleFlow dashboard"
            className="flex items-center gap-3"
            to="/"
          >
            <span className="grid size-9 place-items-center rounded-xl bg-brand-primary font-bold text-white">
              L
            </span>
            <span className="text-sm font-bold tracking-[0.12em] text-slate-900">
              PeopleFlow
            </span>
          </Link>
        </div>
        <div className="flex items-center gap-3">
          {user && (
            <div className="hidden items-center gap-2 sm:flex">
              <Avatar className="bg-brand-subtle text-brand-active">
                {user.fullName.trim().charAt(0).toUpperCase()}
              </Avatar>
              <div>
                <span className="block max-w-48 truncate text-sm font-medium text-slate-700">
                  {user.fullName}
                </span>
                <span className="block text-xs text-slate-500">
                  {user.role === 'ADMIN' ? 'Administrator' : 'Employee'}
                </span>
              </div>
            </div>
          )}
          <Button
            icon={<LogoutOutlined />}
            onClick={handleLogout}
            type="text"
          ></Button>
        </div>
      </div>
    </header>
  );
}
