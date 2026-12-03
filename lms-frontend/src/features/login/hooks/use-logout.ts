import { useQueryClient } from '@tanstack/react-query';

import { useAuthStore } from '@/store/auth-store';

export function useLogout() {
  const queryClient = useQueryClient();

  return () => {
    useAuthStore.getState().clearSession();
    queryClient.clear();
  };
}
