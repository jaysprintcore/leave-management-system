import * as yup from 'yup';

export const passwordSchema = yup
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(20, 'Password must be no more than 20 characters')
  .matches(/[A-Z]/, 'Password must contain an uppercase letter')
  .matches(/[a-z]/, 'Password must contain a lowercase letter')
  .matches(/[0-9]/, 'Password must contain a number')
  .matches(/[!@#$%^&*]/, 'Password must contain a special character')
  .required('Password is required');

export const registerSchema = yup.object({
  firstName: yup
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .required('Name is required'),
  email: yup
    .string()
    .trim()
    .lowercase()
    .email('Enter a valid email address')
    .required('Email is required'),
  password: passwordSchema,
  password2: yup
    .string()
    .oneOf([yup.ref('password')], 'Passwords do not match')
    .required('Confirm your password'),
});
