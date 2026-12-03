import * as yup from 'yup';

export const submitLeaveSchema = yup.object({
  startDate: yup.string().required('Start date is required'),
  endDate: yup
    .string()
    .required('End date is required')
    .test(
      'valid-range',
      'Dates must be in the same year and ordered',
      function (endDate) {
        const parent: unknown = this.parent;
        if (
          typeof parent !== 'object' ||
          parent === null ||
          !('startDate' in parent)
        ) {
          return true;
        }

        const startDate = parent.startDate;
        if (typeof startDate !== 'string' || typeof endDate !== 'string') {
          return true;
        }

        return (
          startDate.slice(0, 4) === endDate.slice(0, 4) && endDate >= startDate
        );
      }
    ),
  reason: yup
    .string()
    .trim()
    .max(1000, 'Reason cannot exceed 1000 characters')
    .required('Reason is required'),
});
