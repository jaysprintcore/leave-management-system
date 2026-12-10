import { useMutation, useQueryClient } from '@tanstack/react-query';

import { type MutationHandler } from '@/lib/react-query';
import { useAntdMessage } from '@/hooks/use-antd-message';
import { useAuthStore } from '@/store/auth-store';

import { login } from '../services/auth-service';
import { type AuthTokenResponse, type LoginCredentials } from '../types/auth';

export const useLoginMutation: MutationHandler<
  AuthTokenResponse,
  LoginCredentials
> = (options) => {
  const queryClient = useQueryClient();
  const message = useAntdMessage();

  return useMutation({
    ...options,
    mutationKey: ['auth', 'login'],
    mutationFn: login,
    onSuccess: async (tokens, variables, context) => {
      queryClient.removeQueries();
      void message.success('Signed in successfully.');
      useAuthStore.getState().setTokens(tokens.token, tokens.refreshToken);
      await options?.onSuccess?.(tokens, variables, context);
    },
  });
};
