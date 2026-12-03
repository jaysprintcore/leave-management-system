import * as yup from 'yup';

export const createEmployeeSchema = yup.object({
  fullName: yup
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(120, 'Name must be no more than 120 characters')
    .required('Name is required'),
  email: yup
    .string()
    .trim()
    .lowercase()
    .email('Enter a valid email address')
    .required('Email is required'),
  password: yup
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(20, 'Password must be no more than 20 characters')
    .matches(/[A-Z]/, 'Password must contain an uppercase letter')
    .matches(/[a-z]/, 'Password must contain a lowercase letter')
    .matches(/[0-9]/, 'Password must contain a number')
    .matches(/[!@#$%^&*]/, 'Password must contain a special character')
    .required('Password is required'),
  totalDays: yup
    .number()
    .typeError('Enter a valid number of leave days')
    .min(0, 'Quota cannot be negative')
    .max(366, 'Quota cannot exceed 366 days')
    .required('Initial yearly quota is required'),
});
