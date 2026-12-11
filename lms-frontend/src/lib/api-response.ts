import { ApiError, type ApiResponse } from '@/types/api';

export function requireApiData<T>(
  response: ApiResponse<T>,
  fallbackMessage: string
): T {
  if (!response.success || response.data == null) {
    throw new ApiError(response.message || fallbackMessage);
  }

  return response.data;
}
