import { Navigate, Outlet, useLocation } from 'react-router-dom';

import ProfileGate from '@/components/auth/profile-gate';
import { useCurrentUserQuery } from '@/features/login/hooks/use-current-user-query';
import { useLogout } from '@/features/login/hooks/use-logout';
import { useAuthStore } from '@/store/auth-store';
import { useAntdMessage } from '@/hooks/use-antd-message';

export default function PrivateRoute() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const logout = useLogout();
  const message = useAntdMessage();
  const location = useLocation();
  const profileQuery = useCurrentUserQuery();
  const handleSignOut = () => {
    void logout().catch((error: unknown) => {
      void message.error(
        error instanceof Error ? error.message : 'Unable to sign out.'
      );
    });
  };

  if (!accessToken) {
    return <Navigate replace state={{ from: location }} to="/login" />;
  }

  if (profileQuery.isLoading) {
    return (
      <ProfileGate
        isLoading
        onRetry={() => {
          void profileQuery.refetch();
        }}
        onSignOut={handleSignOut}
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
        onSignOut={handleSignOut}
      />
    );
  }

  return <Outlet />;
}
