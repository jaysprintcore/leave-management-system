import axios from 'axios';
import {
  type AxiosError,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios';

import { type AuthTokenResponse } from '@/features/login/types/auth';
import { useAuthStore } from '@/store/auth-store';
import { ApiError, type ApiResponse } from '@/types/api';

declare module 'axios' {
  interface AxiosRequestConfig {
    _retry?: boolean;
  }
}

let refreshPromise: Promise<AuthTokenResponse> | null = null;

export const requestInterceptor = (
  config: InternalAxiosRequestConfig
): InternalAxiosRequestConfig => {
  // Read the latest session at request time so login/logout changes apply
  // without recreating the shared Axios client.
  const token = useAuthStore.getState().accessToken;
  if (token) {
    config.headers.set('Authorization', `Bearer ${token}`);
  } else {
    config.headers.delete('Authorization');
  }
  if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
    config.headers.delete('Content-Type');
  }
  return config;
};

export const successInterceptor = (response: AxiosResponse): AxiosResponse => {
  return response;
};

function getValidationMessages(error: unknown): string | undefined {
  if (!Array.isArray(error)) {
    return undefined;
  }

  const messages = error.flatMap((issue: unknown) => {
    if (
      typeof issue === 'object' &&
      issue !== null &&
      'message' in issue &&
      typeof issue.message === 'string'
    ) {
      return [issue.message];
    }

    return [];
  });

  return messages.length ? messages.join(' ') : undefined;
}

function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) {
    return error;
  }

  if (axios.isAxiosError<ApiResponse<unknown>>(error)) {
    const response = error.response?.data;
    const message =
      getValidationMessages(response?.error) ??
      response?.message ??
      (error.request
        ? 'Unable to reach the PeopleFlow server. Check your connection.'
        : error.message);
    return new ApiError(message, error.response?.status, response?.error);
  }

  return new ApiError('Your session expired. Please sign in again.');
}

function isAuthEndpoint(url: string | undefined): boolean {
  return [
    '/users/login',
    '/users/register',
    '/users/refresh',
    '/users/logout',
    '/users/forgot-password',
    '/users/reset-password',
  ].some((endpoint) => url?.includes(endpoint));
}

function refreshTokens(
  refreshToken: string,
  baseURL: string
): Promise<AuthTokenResponse> {
  if (!refreshPromise) {
    refreshPromise = axios
      .post<ApiResponse<AuthTokenResponse>>(
        `${baseURL.replace(/\/+$/, '')}/users/refresh`,
        { refreshToken },
        { timeout: 15000 }
      )
      .then(({ data: response }) => {
        const tokens = response.data;
        if (
          !response.success ||
          !tokens?.token ||
          !tokens.refreshToken ||
          !tokens.refreshTokenExpiresAt
        ) {
          throw new ApiError(
            response.message || 'Unable to refresh your session.'
          );
        }

        useAuthStore
          .getState()
          .setRefreshedTokens(tokens.token, tokens.refreshToken);
        return tokens;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }

  return refreshPromise;
}

export const errorInterceptor = async (
  error: AxiosError<ApiResponse<unknown>>
): Promise<AxiosResponse> => {
  const status = error.response?.status;
  const config = error.config;

  if (status === 401 && config && !config._retry && !isAuthEndpoint(config.url)) {
    const refreshToken = useAuthStore.getState().refreshToken;
    if (refreshToken) {
      config._retry = true;
      try {
        const baseURL =
          config.baseURL?.replace(/\/+$/, '') || 'http://localhost:4000/v1';
        const tokens = await refreshTokens(refreshToken, baseURL);
        config.headers.set('Authorization', `Bearer ${tokens.token}`);

        try {
          return await axios.request(config);
        } catch (retryError) {
          if (
            axios.isAxiosError(retryError) &&
            retryError.response?.status === 401
          ) {
            useAuthStore.getState().clearSession();
          }
          return Promise.reject(toApiError(retryError));
        }
      } catch (refreshError) {
        useAuthStore.getState().clearSession();
        return Promise.reject(toApiError(refreshError));
      }
    }

    useAuthStore.getState().clearSession();
  }

  return Promise.reject(toApiError(error));
};
