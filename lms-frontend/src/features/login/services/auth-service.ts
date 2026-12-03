import { api } from '@/lib/api';
import { ApiError, type ApiResponse } from '@/types/api';
import { useAuthStore } from '@/store/auth-store';

import {
  type AuthTokenResponse,
  type AuthUser,
  type LoginCredentials,
  type RegisterCredentials,
} from '../types/auth';

function requireData<T>(response: ApiResponse<T>, fallbackMessage: string): T {
  if (!response.success || response.data == null) {
    throw new ApiError(response.message || fallbackMessage);
  }

  return response.data;
}

export async function login(
  credentials: LoginCredentials
): Promise<AuthTokenResponse> {
  const { data: response } = await api.post<ApiResponse<AuthTokenResponse>>(
    '/users/login',
    credentials
  );
  return requireData(response, 'Unable to sign in.');
}

export async function register(
  credentials: RegisterCredentials
): Promise<AuthTokenResponse> {
  const { data: response } = await api.post<ApiResponse<AuthTokenResponse>>(
    '/users/register',
    credentials
  );
  return requireData(response, 'Unable to create your account.');
}

export async function getCurrentUser(): Promise<AuthUser> {
  const { data: response } =
    await api.get<ApiResponse<AuthUser>>('/users/profile');
  const user = requireData(response, 'Unable to load your profile.');
  useAuthStore.getState().setUser(user);
  return user;
}
