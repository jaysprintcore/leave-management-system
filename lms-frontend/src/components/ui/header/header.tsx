import { Avatar, Button } from 'antd';
import { Link, useNavigate } from 'react-router-dom';

import { useCurrentUserQuery } from '@/features/login/hooks/use-current-user-query';
import { useLogout } from '@/features/login/hooks/use-logout';

export default function Header() {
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
        <Link
          aria-label="Leave Management System dashboard"
          className="flex items-center gap-3"
          to="/"
        >
          <span className="grid size-9 place-items-center rounded-xl bg-teal-700 font-bold text-white">
            L
          </span>
          <span className="text-sm font-bold tracking-[0.12em] text-slate-900">
            LEAVE MANAGEMENT
          </span>
        </Link>
        <div className="flex items-center gap-3">
          {user && (
            <div className="hidden items-center gap-2 sm:flex">
              <Avatar className="bg-teal-100 text-teal-800">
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
          <Button onClick={handleLogout} type="text">
            Sign out
          </Button>
        </div>
      </div>
    </header>
  );
}
