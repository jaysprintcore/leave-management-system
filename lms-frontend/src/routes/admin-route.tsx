import { Navigate, Outlet } from 'react-router-dom';

import { useCurrentUserQuery } from '@/features/login/hooks/use-current-user-query';

export default function AdminRoute() {
  const { data: user } = useCurrentUserQuery();

  if (user?.role !== 'ADMIN') {
    return <Navigate replace to="/" />;
  }

  return <Outlet />;
}
