import { Navigate, Outlet, useLocation } from 'react-router-dom';

import ProfileGate from '@/components/auth/profile-gate';
import AuthSuccessNotice from '@/features/login/components/auth-success-notice';
import { useCurrentUserQuery } from '@/features/login/hooks/use-current-user-query';
import { useAuthStore } from '@/store/auth-store';

export default function PublicRoute() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const clearSession = useAuthStore((state) => state.clearSession);
  const location = useLocation();
  const profileQuery = useCurrentUserQuery();

  if (accessToken) {
    if (profileQuery.isLoading) {
      return (
        <ProfileGate
          isLoading
          onRetry={() => {
            void profileQuery.refetch();
          }}
          onSignOut={clearSession}
        />
      );
    }

    if (profileQuery.isError || !profileQuery.data) {
      return (
        <ProfileGate
          error={profileQuery.error}
          isLoading={false}
          onRetry={() => {
            void profileQuery.refetch();
          }}
          onSignOut={clearSession}
        />
      );
    }

    const from = (location.state as { from?: { pathname?: string } } | null)
      ?.from?.pathname;
    const defaultPath = profileQuery.data.role === 'ADMIN' ? '/admin' : '/';
    return (
      <Navigate
        replace
        state={location.state as Record<string, unknown> | null}
        to={from || defaultPath}
      />
    );
  }

  return (
    <>
      <AuthSuccessNotice />
      <Outlet />
    </>
  );
}
