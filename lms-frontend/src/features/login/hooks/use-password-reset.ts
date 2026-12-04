import { useMutation, useQuery } from '@tanstack/react-query';

import { ApiError } from '@/types/api';

import {
  forgotPassword,
  resetPassword,
  validateResetPasswordToken,
} from '../services/auth-service';
import {
  type ForgotPasswordInput,
  type ResetPasswordInput,
  type ResetPasswordValidation,
} from '../types/auth';

export function useForgotPasswordMutation() {
  return useMutation<void, ApiError, ForgotPasswordInput>({
    mutationKey: ['auth', 'forgot-password'],
    mutationFn: forgotPassword,
  });
}

export function useResetPasswordMutation() {
  return useMutation<void, ApiError, ResetPasswordInput>({
    mutationKey: ['auth', 'reset-password'],
    mutationFn: resetPassword,
  });
}

export function useValidateResetPasswordQuery(token: string) {
  return useQuery<ResetPasswordValidation, ApiError>({
    queryKey: ['auth', 'validate-reset-password', token],
    queryFn: () => validateResetPasswordToken(token),
    enabled: token.length > 0,
    retry: false,
  });
}
