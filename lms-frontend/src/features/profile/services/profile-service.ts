import { api } from '@/lib/api';
import { requireApiData } from '@/lib/api-response';
import { ApiError, type ApiResponse } from '@/types/api';
import { type AuthUser } from '@/features/login/types/auth';

import {
  type ChangePasswordInput,
  type UpdateProfileInput,
} from '../types/profile';

export async function updateProfile(
  input: UpdateProfileInput
): Promise<AuthUser> {
  const { data: response } = await api.patch<ApiResponse<AuthUser>>(
    '/users/profile',
    input
  );
  return requireApiData(response, 'Unable to update your profile.');
}

export async function uploadProfilePicture(file: File): Promise<AuthUser> {
  const formData = new FormData();
  formData.append('picture', file);
  const { data: response } = await api.post<ApiResponse<AuthUser>>(
    '/users/profile/picture',
    formData
  );
  return requireApiData(response, 'Unable to upload your profile picture.');
}

export async function removeProfilePicture(): Promise<AuthUser> {
  const { data: response } = await api.delete<ApiResponse<AuthUser>>(
    '/users/profile/picture'
  );
  return requireApiData(response, 'Unable to remove your profile picture.');
}

export async function changePassword(
  input: ChangePasswordInput
): Promise<void> {
  const { data: response } = await api.post<ApiResponse<null>>(
    '/users/change-password',
    input
  );
  if (!response.success) {
    throw new ApiError(response.message || 'Unable to change your password.');
  }
}
