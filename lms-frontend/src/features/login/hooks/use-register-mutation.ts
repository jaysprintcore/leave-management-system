import { useMutation, useQueryClient } from '@tanstack/react-query';

import { type MutationHandler } from '@/lib/react-query';
import { useAuthStore } from '@/store/auth-store';

import { register } from '../services/auth-service';
import {
  type AuthTokenResponse,
  type RegisterCredentials,
} from '../types/auth';

export const useRegisterMutation: MutationHandler<
  AuthTokenResponse,
  RegisterCredentials
> = (options) => {
  const queryClient = useQueryClient();

  return useMutation({
    ...options,
    mutationKey: ['auth', 'register'],
    mutationFn: register,
    onSuccess: async (tokens, variables, context) => {
      queryClient.removeQueries();
      useAuthStore.getState().setTokens(tokens.token, tokens.refreshToken);
      await options?.onSuccess?.(tokens, variables, context);
    },
  });
};
