import { useQueryClient } from '@tanstack/react-query';

import { revokeSession } from '@/features/login/services/auth-service';
import { useAuthStore } from '@/store/auth-store';

export function useLogout() {
  const queryClient = useQueryClient();

  return async () => {
    const refreshToken = useAuthStore.getState().refreshToken;
    try {
      if (refreshToken) {
        await revokeSession(refreshToken);
      }
    } finally {
      useAuthStore.getState().clearSession();
      queryClient.clear();
    }
  };
}
