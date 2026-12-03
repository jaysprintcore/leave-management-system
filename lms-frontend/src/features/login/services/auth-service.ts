import { api } from '@/lib/api';
import { requireApiData } from '@/lib/api-response';
import { type ApiResponse } from '@/types/api';
import { useAuthStore } from '@/store/auth-store';

import {
  type AuthTokenResponse,
  type AuthUser,
  type LoginCredentials,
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

export async function getCurrentUser(): Promise<AuthUser> {
  const { data: response } =
    await api.get<ApiResponse<AuthUser>>('/users/profile');
  const user = requireApiData(response, 'Unable to load your profile.');
  useAuthStore.getState().setUser(user);
  return user;
}
