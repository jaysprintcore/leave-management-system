import { useQuery } from '@tanstack/react-query';

import { ApiError } from '@/types/api';
import { useAuthStore } from '@/store/auth-store';

import { getCurrentUser } from '../services/auth-service';
import { type AuthUser } from '../types/auth';

export function useCurrentUserQuery() {
  const accessToken = useAuthStore((state) => state.accessToken);

  return useQuery<AuthUser, ApiError>({
    queryKey: ['auth', 'profile'],
    queryFn: getCurrentUser,
    enabled: Boolean(accessToken),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
}
