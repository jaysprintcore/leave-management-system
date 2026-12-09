import {
  type AxiosError,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios';

import { useAuthStore } from '@/store/auth-store';
import { ApiError, type ApiResponse } from '@/types/api';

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

export const errorInterceptor = (
  error: AxiosError<ApiResponse<unknown>>
): Promise<never> => {
  const status = error.response?.status;
  const response = error.response?.data;

  if (status === 401) {
    // A rejected credential invalidates the local session before the UI
    // handles the failed request.
    useAuthStore.getState().clearSession();
  }

  const message =
    getValidationMessages(response?.error) ??
    response?.message ??
    (error.request
      ? 'Unable to reach the PeopleFlow server. Check your connection.'
      : error.message);

  return Promise.reject(new ApiError(message, status, response?.error));
};
