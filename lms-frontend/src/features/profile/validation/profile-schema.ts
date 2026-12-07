import * as yup from 'yup';

import { type ExperienceCategory } from '@/features/login/types/auth';

import { passwordSchema } from '@/features/login/validation/register-schema';

export interface ProfileFormValues {
  fullName: string;
  position: string;
  experienceCategory: ExperienceCategory | null;
}

export const profileSchema = yup.object({
  fullName: yup
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(100, 'Name must be no more than 100 characters')
    .required('Name is required'),
  position: yup
    .string()
    .max(100, 'Position must be no more than 100 characters')
    .defined(),
  experienceCategory: yup
    .mixed<ExperienceCategory>()
    .oneOf(['ZERO_TO_THREE', 'THREE_TO_FIVE', 'FIVE_TO_TEN', 'TEN_PLUS'])
    .nullable()
    .defined(),
});

export const changePasswordFormSchema = yup.object({
  currentPassword: yup.string().required('Current password is required'),
  newPassword: passwordSchema,
  confirmNewPassword: yup
    .string()
    .oneOf([yup.ref('newPassword')], 'Passwords do not match')
    .required('Please confirm your new password'),
});
