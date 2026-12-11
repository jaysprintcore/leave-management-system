import { z } from 'zod';

// Error messages
const minLengthErrorMessage = 'Password must be at least 8 characters long';
const maxLengthErrorMessage = 'Password must not exceed 20 characters';
const uppercaseErrorMessage = 'Password must contain at least one uppercase letter';
const lowercaseErrorMessage = 'Password must contain at least one lowercase letter';
const numberErrorMessage = 'Password must contain at least one number';
const specialCharacterErrorMessage =
  'Password must contain at least one special character (!@#$%^&*)';

const emailSchema = z
  .string()
  .email({ message: 'Invalid email format' })
  .nonempty({ message: 'Email is required' })
  .transform(email => email.toLowerCase());

// Reusable password schema
export const passwordSchema = z
  .string()
  .min(8, { message: minLengthErrorMessage })
  .max(20, { message: maxLengthErrorMessage })
  .refine(password => /[A-Z]/.test(password), {
    message: uppercaseErrorMessage,
  })
  .refine(password => /[a-z]/.test(password), {
    message: lowercaseErrorMessage,
  })
  .refine(password => /[0-9]/.test(password), { message: numberErrorMessage })
  .refine(password => /[!@#$%^&*]/.test(password), {
    message: specialCharacterErrorMessage,
  });

// Register schema
export const registerSchema = z.object({
  email: emailSchema,
  firstName: z
    .string()
    .min(2, { message: 'First name must be at least 2 characters long' })
    .nonempty({ message: 'First name is required' }),
  password: passwordSchema,
});

// Login schema
export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().nonempty({ message: 'Password is required' }),
});

export const refreshTokenSchema = z
  .object({
    refreshToken: z.string().regex(/^[a-f0-9]{64}$/i),
  })
  .strict();

export const forgotPasswordSchema = z
  .object({
    email: z
      .string()
      .trim()
      .email({ message: 'Invalid email format' })
      .transform(email => email.toLowerCase()),
  })
  .strict();

export const resetPasswordSchema = z
  .object({
    token: z.string().min(1),
    password: passwordSchema,
  })
  .strict();

export const validateResetPasswordQuerySchema = z.object({
  token: z.string().min(1),
});

export const createEmployeeSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: emailSchema,
  password: passwordSchema,
});

export const updateLeaveSettingsSchema = z.object({
  defaultAnnualQuota: z.number().min(0).max(366),
});

export const updateEmployeeStatusSchema = z.object({
  isActive: z.boolean(),
});

export const experienceCategorySchema = z.enum([
  'ZERO_TO_THREE',
  'THREE_TO_FIVE',
  'FIVE_TO_TEN',
  'TEN_PLUS',
]);

export const updateProfileSchema = z
  .object({
    fullName: z.string().trim().min(2).max(100).optional(),
    position: z
      .string()
      .trim()
      .max(100)
      .transform(value => value || null)
      .nullable()
      .optional(),
    experienceCategory: experienceCategorySchema.nullable().optional(),
  })
  .strict()
  .refine(input => Object.keys(input).length > 0, {
    message: 'Provide at least one profile field to update',
  });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1),
    newPassword: passwordSchema,
  })
  .strict()
  .refine(input => input.currentPassword !== input.newPassword, {
    path: ['newPassword'],
    message: 'New password must differ from your current password',
  });

export const userIdParamSchema = z.object({
  id: z.uuid(),
});
