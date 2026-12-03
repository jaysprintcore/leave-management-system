import * as yup from 'yup';

export const leaveSettingsSchema = yup.object({
  defaultAnnualQuota: yup
    .number()
    .typeError('Enter a valid number of leave days')
    .min(0, 'Quota cannot be negative')
    .max(366, 'Quota cannot exceed 366 days')
    .required('Default yearly quota is required'),
});
