import { useMutation, useQueryClient } from '@tanstack/react-query';

import { type AuthUser } from '@/features/login/types/auth';
import { useAuthStore } from '@/store/auth-store';
import { ApiError } from '@/types/api';

import {
  changePassword,
  removeProfilePicture,
  updateProfile,
  uploadProfilePicture,
} from '../services/profile-service';
import {
  type ChangePasswordInput,
  type UpdateProfileInput,
} from '../types/profile';

const profileQueryKey = ['auth', 'profile'];

function syncProfile(
  queryClient: ReturnType<typeof useQueryClient>,
  user: AuthUser
) {
  queryClient.setQueryData(profileQueryKey, user);
  useAuthStore.getState().setUser(user);
}

export function useUpdateProfileMutation() {
  const queryClient = useQueryClient();

  return useMutation<AuthUser, ApiError, UpdateProfileInput>({
    mutationFn: updateProfile,
    onSuccess: (user) => syncProfile(queryClient, user),
  });
}

export function useUploadProfilePictureMutation() {
  const queryClient = useQueryClient();

  return useMutation<AuthUser, ApiError, File>({
    mutationFn: uploadProfilePicture,
    onSuccess: (user) => syncProfile(queryClient, user),
  });
}

export function useRemoveProfilePictureMutation() {
  const queryClient = useQueryClient();

  return useMutation<AuthUser, ApiError>({
    mutationFn: removeProfilePicture,
    onSuccess: (user) => syncProfile(queryClient, user),
  });
}

export function useChangePasswordMutation() {
  return useMutation<void, ApiError, ChangePasswordInput>({
    mutationFn: changePassword,
  });
}
