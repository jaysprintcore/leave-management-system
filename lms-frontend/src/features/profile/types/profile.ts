import { type ExperienceCategory } from '@/features/login/types/auth';

export interface UpdateProfileInput {
  fullName?: string;
  position?: string | null;
  experienceCategory?: ExperienceCategory | null;
}

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
}

export interface ChangePasswordFormValues extends ChangePasswordInput {
  confirmNewPassword: string;
}

export const experienceCategoryOptions: {
  value: ExperienceCategory;
  label: string;
}[] = [
  { value: 'ZERO_TO_THREE', label: '0-3 years' },
  { value: 'THREE_TO_FIVE', label: '3-5 years' },
  { value: 'FIVE_TO_TEN', label: '5-10 years' },
  { value: 'TEN_PLUS', label: '10+ years' },
];

export function getExperienceCategoryLabel(
  value: ExperienceCategory | null | undefined
): string {
  return (
    experienceCategoryOptions.find((option) => option.value === value)?.label ??
    'Not set'
  );
}

export function getUserInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length > 1) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return parts[0]?.[0]?.toUpperCase() ?? '?';
}
