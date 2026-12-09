import { api } from '@/lib/api';
import { requireApiData } from '@/lib/api-response';
import { ApiError, type ApiResponse } from '@/types/api';
import { useAuthStore } from '@/store/auth-store';

import {
  type AuthTokenResponse,
  type AuthUser,
  type ForgotPasswordInput,
  type LoginCredentials,
  type ResetPasswordInput,
  type ResetPasswordValidation,
  type RegisterCredentials,
} from '../types/auth';

export async function login(
  credentials: LoginCredentials
): Promise<AuthTokenResponse> {
  const { data: response } = await api.post<ApiResponse<AuthTokenResponse>>(
    '/users/login',
    credentials
  );
  return requireApiData(response, 'Unable to sign in.');
}

export async function revokeSession(refreshToken: string): Promise<void> {
  const { data: response } = await api.post<ApiResponse<null>>('/users/logout', {
    refreshToken,
  });
  if (!response.success) {
    throw new ApiError(response.message || 'Unable to sign out.');
  }
}

export async function register(
  credentials: RegisterCredentials
): Promise<AuthTokenResponse> {
  const { data: response } = await api.post<ApiResponse<AuthTokenResponse>>(
    '/users/register',
    {
      email: credentials.email,
      firstName: credentials.firstName,
      password: credentials.password,
    }
  );
  return requireApiData(response, 'Unable to create your account.');
}

export async function forgotPassword(
  input: ForgotPasswordInput
): Promise<void> {
  const { data: response } = await api.post<ApiResponse<null>>(
    '/users/forgot-password',
    input
  );
  if (!response.success) {
    throw new ApiError(
      response.message || 'Unable to send password reset email.'
    );
  }
}

export async function validateResetPasswordToken(
  token: string
): Promise<ResetPasswordValidation> {
  const { data: response } = await api.get<
    ApiResponse<ResetPasswordValidation>
  >('/users/reset-password/validate', { params: { token } });
  return requireApiData(response, 'Unable to validate reset link.');
}

export async function resetPassword(input: ResetPasswordInput): Promise<void> {
  const { data: response } = await api.post<ApiResponse<null>>(
    '/users/reset-password',
    input
  );
  if (!response.success) {
    throw new ApiError(response.message || 'Unable to reset password.');
  }
}

export async function getCurrentUser(): Promise<AuthUser> {
  const { data: response } =
    await api.get<ApiResponse<AuthUser>>('/users/profile');
  const user = requireApiData(response, 'Unable to load your profile.');
  useAuthStore.getState().setUser(user);
  return user;
}
