import {
  LeftOutlined,
  RightOutlined,
  UploadOutlined,
} from '@ant-design/icons';
import {
  Alert,
  App as AntdApp,
  Button,
  Calendar,
  Card,
  DatePicker,
  Empty,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Spin,
  Switch,
  Table,
  Tag,
  Tooltip,
} from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useFormik } from 'formik';
import { useMemo, useState } from 'react';
import * as yup from 'yup';

import {
  useAdminHolidaysQuery,
  useBulkHolidayMutation,
  useCalendarQuery,
  useCreateHolidayMutation,
  useDeleteHolidayMutation,
  useHolidaysQuery,
  useUpdateHolidayMutation,
} from '@/features/holiday/hooks/use-holidays';
import { getHolidayImpact } from '@/features/holiday/services/holiday-service';
import {
  type CalendarLeave,
  type Holiday,
  type HolidayInput,
} from '@/features/holiday/types/holiday';
import { useCurrentUserQuery } from '@/features/login/hooks/use-current-user-query';
import { useAntdMessage } from '@/hooks/use-antd-message';
import { ApiError } from '@/types/api';

interface HolidayFormValues {
  date: string;
  name: string;
  description: string;
  isActive: boolean;
}

interface BulkFormValues {
  csv: string;
}

interface BulkPreviewRow {
  line: number;
  date: string;
  name: string;
  error?: string;
}

interface BulkItemError {
  index: number;
  messages: string[];
}

function isBulkItemError(item: unknown): item is BulkItemError {
  return (
    typeof item === 'object' &&
    item !== null &&
    'index' in item &&
    typeof item.index === 'number' &&
    'messages' in item &&
    Array.isArray(item.messages) &&
    item.messages.every((message: unknown) => typeof message === 'string')
  );
}

function isAllowedDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return false;
  }
  const parsedDate = new Date(`${date}T00:00:00.000Z`);
  if (
    Number.isNaN(parsedDate.getTime()) ||
    parsedDate.toISOString().slice(0, 10) !== date
  ) {
    return false;
  }
  const year = Number(date.slice(0, 4));
  const currentYear = new Date().getUTCFullYear();
  return year >= currentYear - 1 && year <= currentYear + 2;
}

const holidayFormSchema = yup.object({
  date: yup
    .string()
    .required('Date is required')
    .test('allowed-date', 'Choose a valid date in the allowed year range', isAllowedDate),
  name: yup
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(100, 'Name cannot exceed 100 characters')
    .required('Holiday name is required'),
  description: yup
    .string()
    .max(255, 'Description cannot exceed 255 characters')
    .defined(),
  isActive: yup.boolean().required(),
});

const bulkFormSchema = yup.object({
  csv: yup.string().trim().required('Enter at least one holiday row'),
});

function parseBulkPreview(
  input: string,
  existingDates: ReadonlySet<string>
): BulkPreviewRow[] {
  const parsedRows = input
    .split(/\r?\n/)
    .map((line, index) => ({ line: index + 1, raw: line.trim() }))
    .filter(row => row.raw.length > 0)
    .map<BulkPreviewRow>(row => {
      const separator = row.raw.indexOf(',');
      if (separator < 0) {
        return {
          line: row.line,
          date: '',
          name: '',
          error: 'Use the format YYYY-MM-DD, Holiday name',
        };
      }

      const date = row.raw.slice(0, separator).trim();
      const name = row.raw.slice(separator + 1).trim();
      return { line: row.line, date, name };
    });

  const dateCounts = new Map<string, number>();
  for (const row of parsedRows) {
    if (isAllowedDate(row.date)) {
      dateCounts.set(row.date, (dateCounts.get(row.date) ?? 0) + 1);
    }
  }

  const validatedRows = parsedRows.map(row => {
    if (row.error) {
      return row;
    }
    if (!row.date || !isAllowedDate(row.date)) {
      return { ...row, error: 'Date is invalid or outside the allowed year range' };
    }
    if (row.name.length < 2 || row.name.length > 100) {
      return { ...row, error: 'Name must be 2–100 characters' };
    }
    if (existingDates.has(row.date)) {
      return { ...row, error: 'A holiday already exists on this date' };
    }
    if ((dateCounts.get(row.date) ?? 0) > 1) {
      return { ...row, error: 'Date is repeated in this upload' };
    }
    return row;
  });
  let validCount = 0;
  return validatedRows.map(row => {
    if (row.error) {
      return row;
    }
    if (validCount >= 100) {
      return {
        ...row,
        error: 'A request can include at most 100 holidays; split this upload.',
      };
    }
    validCount += 1;
    return row;
  });
}

function isWorkingDate(
  date: Dayjs,
  holidayDates: ReadonlySet<string>
): boolean {
  return date.day() !== 0 && date.day() !== 6 && !holidayDates.has(date.format('YYYY-MM-DD'));
}

function leaveIncludesDate(leave: CalendarLeave, date: Dayjs): boolean {
  const isoDate = date.format('YYYY-MM-DD');
  return leave.startDate <= isoDate && leave.endDate >= isoDate;
}

export default function HolidaysPage() {
  const currentYear = new Date().getUTCFullYear();
  const [panelDate, setPanelDate] = useState<Dayjs>(() => dayjs());
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedHoliday, setSelectedHoliday] = useState<Holiday | null>(null);
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [bulkServerErrors, setBulkServerErrors] = useState<Map<number, string>>(
    () => new Map()
  );
  const { data: user } = useCurrentUserQuery();
  const isAdmin = user?.role === 'ADMIN';
  const { modal } = AntdApp.useApp();
  const message = useAntdMessage();
  const calendarQuery = useCalendarQuery(panelDate.year(), panelDate.month() + 1);
  const holidaysQuery = useHolidaysQuery(panelDate.year());
  const adminHolidaysQuery = useAdminHolidaysQuery(panelDate.year(), isAdmin);
  const createMutation = useCreateHolidayMutation();
  const updateMutation = useUpdateHolidayMutation();
  const deleteMutation = useDeleteHolidayMutation();
  const bulkMutation = useBulkHolidayMutation();

  const adminHolidayByDate = useMemo(
    () => new Map((adminHolidaysQuery.data ?? []).map(holiday => [holiday.date, holiday])),
    [adminHolidaysQuery.data]
  );
  const calendarHolidayByDate = useMemo(() => {
    const holidays = new Map(
      (calendarQuery.data?.holidays ?? []).map(holiday => [holiday.date, holiday])
    );
    if (isAdmin) {
      for (const holiday of adminHolidaysQuery.data ?? []) {
        holidays.set(holiday.date, holiday);
      }
    }
    return holidays;
  }, [calendarQuery.data?.holidays, adminHolidaysQuery.data, isAdmin]);
  const activeHolidayDateSet = useMemo(
    () => new Set((calendarQuery.data?.holidays ?? []).map(holiday => holiday.date)),
    [calendarQuery.data?.holidays]
  );

  const formik = useFormik<HolidayFormValues>({
    enableReinitialize: true,
    initialValues: {
      date: selectedHoliday?.date ?? selectedDate ?? '',
      name: selectedHoliday?.name ?? '',
      description: selectedHoliday?.description ?? '',
      isActive: selectedHoliday?.isActive ?? true,
    },
    validationSchema: holidayFormSchema,
    onSubmit: async (values, { setFieldError, setSubmitting }) => {
      try {
        const input: HolidayInput = {
          date: values.date,
          name: values.name.trim(),
          description: values.description.trim() || null,
        };

        if (selectedHoliday) {
          const impact = await getHolidayImpact(selectedHoliday.date);
          if (impact.affectedLeaveCount > 0) {
            const shouldContinue = await new Promise<boolean>(resolve => {
              modal.confirm({
                title: 'Existing leave requests include this date',
                content: `${impact.affectedLeaveCount} pending or approved leave requests already include this date. They will not change.`,
                okText: 'Continue',
                cancelText: 'Cancel',
                onOk: () => resolve(true),
                onCancel: () => resolve(false),
              });
            });
            if (!shouldContinue) {
              return;
            }
          }

          await updateMutation.mutateAsync({
            id: selectedHoliday.id,
            ...input,
            isActive: values.isActive,
          });
          void message.success('Holiday updated.');
        } else {
          await createMutation.mutateAsync(input);
          void message.success('Holiday added.');
        }

        setSelectedDate(null);
        setSelectedHoliday(null);
      } catch (error) {
        if (error instanceof ApiError && error.status === 409) {
          setFieldError('date', error.message);
        } else {
          void message.error(
            error instanceof Error ? error.message : 'Unable to save holiday.'
          );
        }
      } finally {
        setSubmitting(false);
      }
    },
  });

  const bulkFormik = useFormik<BulkFormValues>({
    initialValues: { csv: '' },
    validationSchema: bulkFormSchema,
    onSubmit: async (values, { setSubmitting }) => {
      const validRows = bulkRows.filter(row => !row.error);
      if (!values.csv.trim() || validRows.length === 0) {
        void message.error('There are no valid holiday rows to create.');
        setSubmitting(false);
        return;
      }

      try {
        if (bulkRows.some(row => row.error)) {
          void message.warning('Invalid rows will be skipped; valid rows will be submitted.');
        }
        const result = await bulkMutation.mutateAsync(
          validRows.map(row => ({
            date: row.date,
            name: row.name,
          }))
        );
        void message.success(`${result.createdCount} holidays created.`);
        setBulkModalOpen(false);
        bulkFormik.resetForm();
      } catch (error) {
        if (error instanceof ApiError && Array.isArray(error.details)) {
          const itemErrors = error.details.filter(isBulkItemError);
          const rowErrors = new Map<number, string>();
          for (const item of itemErrors) {
            const row = validRows[item.index - 1];
            if (row) {
              rowErrors.set(row.line, item.messages.join(' '));
            }
          }
          setBulkServerErrors(rowErrors);
        }
        void message.error(
          error instanceof Error ? error.message : 'Unable to create holidays.'
        );
      } finally {
        setSubmitting(false);
      }
    },
  });

  const existingDates = useMemo(
    () => new Set((adminHolidaysQuery.data ?? []).map(holiday => holiday.date)),
    [adminHolidaysQuery.data]
  );
  const bulkRows = useMemo(
    () =>
      parseBulkPreview(bulkFormik.values.csv, existingDates).map(row => ({
        ...row,
        error: row.error ?? bulkServerErrors.get(row.line),
      })),
    [bulkFormik.values.csv, existingDates, bulkServerErrors]
  );

  const closeHolidayModal = () => {
    setSelectedDate(null);
    setSelectedHoliday(null);
    formik.resetForm();
  };

  const openHolidayModal = (date: Dayjs) => {
    if (!isAdmin || !adminHolidaysQuery.data) {
      return;
    }
    const isoDate = date.format('YYYY-MM-DD');
    setSelectedDate(isoDate);
    setSelectedHoliday(adminHolidayByDate.get(isoDate) ?? null);
  };

  const deleteSelectedHoliday = async () => {
    if (!selectedHoliday) {
      return;
    }
    try {
      const impact = await getHolidayImpact(selectedHoliday.date);
      if (impact.affectedLeaveCount > 0) {
        const shouldContinue = await new Promise<boolean>(resolve => {
          modal.confirm({
            title: 'Existing leave requests include this date',
            content: `${impact.affectedLeaveCount} pending or approved leave requests already include this date. They will not change.`,
            okText: 'Delete holiday',
            okButtonProps: { danger: true },
            cancelText: 'Cancel',
            onOk: () => resolve(true),
            onCancel: () => resolve(false),
          });
        });
        if (!shouldContinue) {
          return;
        }
      }
      await deleteMutation.mutateAsync(selectedHoliday.id);
      void message.success('Holiday deleted.');
      closeHolidayModal();
    } catch (error) {
      void message.error(
        error instanceof Error ? error.message : 'Unable to delete holiday.'
      );
    }
  };

  const onBulkFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) {
      return;
    }
    try {
      const contents = await file.text();
      setBulkServerErrors(new Map());
      await bulkFormik.setFieldValue('csv', contents);
    } catch (error) {
      void message.error(
        error instanceof Error ? error.message : 'Unable to read CSV file.'
      );
    }
  };

  const minDate = dayjs(`${currentYear - 1}-01-01`);
  const maxDate = dayjs(`${currentYear + 2}-12-31`);
  const yearOptions = Array.from({ length: 4 }, (_, index) => {
    const year = currentYear - 1 + index;
    return { value: year, label: String(year) };
  });
  const monthOptions = Array.from({ length: 12 }, (_, month) => ({
    value: month,
    label: dayjs().month(month).format('MMMM'),
  }));

  const handlePanelDateChange = (date: Dayjs) => {
    if (date.isBefore(minDate, 'day') || date.isAfter(maxDate, 'day')) {
      return;
    }
    setPanelDate(date);
  };

  const removeHoliday = (id: string) => {
    const holiday = adminHolidaysQuery.data?.find(item => item.id === id);
    if (holiday) {
      setSelectedDate(holiday.date);
      setSelectedHoliday(holiday);
    }
  };

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.14em] text-brand-active">
            PeopleFlow workspace
          </p>
          <h1 className="mt-2 text-3xl font-semibold text-slate-950">
            Holiday calendar
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Holidays and approved leave are shown alongside your calendar.
          </p>
        </div>
        {isAdmin && (
          <Button
            onClick={() => {
              bulkFormik.resetForm();
              setBulkServerErrors(new Map());
              setBulkModalOpen(true);
            }}
            type="primary"
          >
            Add holidays in bulk
          </Button>
        )}
      </header>

      {calendarQuery.isError && (
        <Alert
          message={calendarQuery.error.message}
          showIcon
          type="error"
        />
      )}
      {isAdmin && adminHolidaysQuery.isError && (
        <Alert
          message={adminHolidaysQuery.error.message}
          showIcon
          type="error"
        />
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(18rem,0.8fr)]">
        <Card
          bodyStyle={{ padding: 16 }}
          title={
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span>Calendar</span>
              {calendarQuery.isFetching && <Spin size="small" />}
            </div>
          }
        >
          <Calendar
            fullCellRender={(date, info) => {
              if (info.type !== 'date') {
                return info.originNode;
              }

              const dateKey = date.format('YYYY-MM-DD');
              const holiday = calendarHolidayByDate.get(dateKey);
              const isWeekend = date.day() === 0 || date.day() === 6;
              const isMutedDate = isWeekend || Boolean(holiday);
              const isSelected = date.isSame(panelDate, 'day');
              const leaves = (calendarQuery.data?.myLeaves ?? []).filter(
                leave =>
                  leaveIncludesDate(leave, date) &&
                  isWorkingDate(date, activeHolidayDateSet)
              );

              return (
                <div
                  className={`ant-picker-cell-inner ant-picker-calendar-date ${
                    date.isSame(dayjs(), 'day')
                      ? 'ant-picker-calendar-date-today'
                      : ''
                  }`}
                  style={{
                    backgroundColor: isSelected ? 'transparent' : undefined,
                  }}
                >
                  <div
                    className="ant-picker-calendar-date-value flex justify-center"
                  >
                    <span
                      className={`inline-flex min-w-8 items-center justify-center rounded-md ${
                        isSelected ? 'h-8 bg-brand-primary text-white' : ''
                      }`}
                      style={{
                        color: isSelected
                          ? '#fff'
                          : isMutedDate
                            ? '#94a3b8'
                            : undefined,
                      }}
                    >
                      {date.format('DD')}
                    </span>
                  </div>
                  <div
                    className="ant-picker-calendar-date-content min-h-6 max-h-6"
                    style={{ overflow: 'hidden' }}
                  >
                   
                    {leaves.map(leave => (
                      <Tag
                        className="block max-w-full truncate"
                        color={leave.status === 'APPROVED' ? 'blue' : 'gold'}
                        key={leave.id}
                      >
                        {leave.dayType === 'FULL'
                          ? leave.status === 'APPROVED'
                            ? 'Approved leave'
                            : 'Pending leave'
                          : `1/2 ${
                              leave.dayType === 'HALF_FIRST'
                                ? 'First half'
                                : 'Second half'
                            }`}
                      </Tag>
                    ))}
                  </div>
                </div>
              );
            }}
            fullscreen={false}
            styles={{ item: { verticalAlign: 'top' } }}
            headerRender={({ value, onChange }) => (
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <Space>
                  <Button
                    aria-label="Previous month"
                    disabled={!value.isAfter(minDate, 'month')}
                    icon={<LeftOutlined />}
                    onClick={() => {
                      const next = value.subtract(1, 'month');
                      handlePanelDateChange(next);
                      onChange(next);
                    }}
                    size="small"
                  />
                  <Select
                    aria-label="Calendar month"
                    className="w-36"
                    onChange={month => {
                      const next = value.month(month);
                      handlePanelDateChange(next);
                      onChange(next);
                    }}
                    options={monthOptions}
                    value={value.month()}
                  />
                  <Select
                    aria-label="Calendar year"
                    className="w-24"
                    onChange={year => {
                      const next = value.year(year);
                      handlePanelDateChange(next);
                      onChange(next);
                    }}
                    options={yearOptions}
                    value={value.year()}
                  />
                  <Button
                    aria-label="Next month"
                    disabled={!value.isBefore(maxDate, 'month')}
                    icon={<RightOutlined />}
                    onClick={() => {
                      const next = value.add(1, 'month');
                      handlePanelDateChange(next);
                      onChange(next);
                    }}
                    size="small"
                  />
                </Space>
                {isAdmin && (
                  <span className="text-xs text-slate-500">
                    Select a date to add or edit a holiday
                  </span>
                )}
              </div>
            )}
            onChange={setPanelDate}
            onPanelChange={setPanelDate}
            onSelect={(date, info) => {
              if (info.source === 'date') {
                openHolidayModal(date);
              }
            }}
            validRange={[minDate, maxDate]}
            value={panelDate}
          />
        </Card>

        <Card
          bodyStyle={{ padding: 16 }}
          title={`Holidays in ${panelDate.year()}`}
        >
          {holidaysQuery.isLoading && !holidaysQuery.data ? (
            <div className="py-8 text-center">
              <Spin />
            </div>
          ) : holidaysQuery.isError ? (
            <Alert message={holidaysQuery.error.message} type="error" />
          ) : holidaysQuery.data && holidaysQuery.data.length > 0 ? (
            <div className="max-h-[34rem] space-y-3 overflow-y-auto">
              {holidaysQuery.data.map(holiday => (
                <button
                  className="flex w-full items-start justify-between gap-3 rounded-lg border border-slate-200 p-3 text-left transition hover:border-brand-border hover:bg-sky-50"
                  key={holiday.id}
                  onClick={() => {
                    if (isAdmin) {
                      removeHoliday(holiday.id);
                    }
                  }}
                  type="button"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-slate-900">
                      {holiday.name}
                    </span>
                    {holiday.description && (
                      <span className="mt-1 block text-xs text-slate-500">
                        {holiday.description}
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 text-right text-xs text-slate-500">
                    {dayjs(holiday.date).format('ddd, D MMM')}
                    <br />
                    {dayjs(holiday.date).format('dddd')}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <Empty
              description="No holidays are listed for this year."
              image={Empty.PRESENTED_IMAGE_SIMPLE}
            />
          )}
        </Card>
      </div>

      <div className="flex flex-wrap gap-x-5 gap-y-2 rounded-xl bg-white px-4 py-3 text-sm text-slate-700">
        <span className="inline-flex items-center gap-2">
          <Tag color="volcano">Holiday</Tag>
          Public holiday
        </span>
        <span className="inline-flex items-center gap-2">
          <Tag color="blue">Approved</Tag>
          Approved leave
        </span>
        <span className="inline-flex items-center gap-2">
          <Tag color="gold">Pending</Tag>
          Pending leave
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="size-4 rounded bg-slate-100" />
          Weekend
        </span>
      </div>

      <Modal
        cancelText="Cancel"
        confirmLoading={formik.isSubmitting || createMutation.isPending || updateMutation.isPending}
        okText={selectedHoliday ? 'Save changes' : 'Add holiday'}
        onCancel={closeHolidayModal}
        onOk={() => void formik.submitForm()}
        open={isAdmin && selectedDate !== null}
        title={selectedHoliday ? 'Edit holiday' : 'Add holiday'}
      >
        <form className="space-y-4" noValidate onSubmit={formik.handleSubmit}>
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="holiday-date">
              Date
            </label>
            <DatePicker
              className="w-full"
              disabledDate={date => !isAllowedDate(date.format('YYYY-MM-DD'))}
              format="YYYY-MM-DD"
              id="holiday-date"
              onChange={date => {
                void formik.setFieldValue('date', date?.format('YYYY-MM-DD') ?? '');
              }}
              value={formik.values.date ? dayjs(formik.values.date) : null}
            />
            {formik.touched.date && formik.errors.date && (
              <p className="mt-1 text-sm text-red-600" role="alert">
                {formik.errors.date}
              </p>
            )}
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="holiday-name">
              Name
            </label>
            <Input
              id="holiday-name"
              maxLength={100}
              name="name"
              onBlur={formik.handleBlur}
              onChange={formik.handleChange}
              value={formik.values.name}
            />
            {formik.touched.name && formik.errors.name && (
              <p className="mt-1 text-sm text-red-600" role="alert">
                {formik.errors.name}
              </p>
            )}
          </div>
          <div>
            <label
              className="mb-1 block text-sm font-medium"
              htmlFor="holiday-description"
            >
              Description (optional)
            </label>
            <Input.TextArea
              id="holiday-description"
              maxLength={255}
              name="description"
              onBlur={formik.handleBlur}
              onChange={formik.handleChange}
              value={formik.values.description}
            />
            {formik.touched.description && formik.errors.description && (
              <p className="mt-1 text-sm text-red-600" role="alert">
                {formik.errors.description}
              </p>
            )}
          </div>
          {selectedHoliday && (
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-700">
                Active for leave calculations
              </span>
              <Switch
                checked={formik.values.isActive}
                onChange={value => {
                  void formik.setFieldValue('isActive', value);
                }}
              />
            </div>
          )}
          {selectedHoliday && (
            <Popconfirm
              cancelText="Keep holiday"
              description="This holiday will be removed from future leave calculations. Existing leave requests will not change."
              okButtonProps={{
                danger: true,
                loading: deleteMutation.isPending,
              }}
              okText="Delete"
              onConfirm={() => void deleteSelectedHoliday()}
              title="Delete this holiday?"
            >
              <Button danger loading={deleteMutation.isPending}>
                Delete holiday
              </Button>
            </Popconfirm>
          )}
        </form>
      </Modal>

      <Modal
        cancelText="Cancel"
        confirmLoading={bulkFormik.isSubmitting || bulkMutation.isPending}
        okButtonProps={{ disabled: !bulkRows.some(row => !row.error) }}
        okText={`Create ${bulkRows.filter(row => !row.error).length} valid holidays`}
        onCancel={() => setBulkModalOpen(false)}
        onOk={() => void bulkFormik.submitForm()}
        open={bulkModalOpen}
        title="Add holidays in bulk"
        width={720}
      >
        <form noValidate onSubmit={bulkFormik.handleSubmit}>
          <p className="mb-3 text-sm text-slate-600">
            Enter one holiday per line using <code>YYYY-MM-DD, Holiday name</code>.
          </p>
          <Input.TextArea
            autoSize={{ minRows: 5, maxRows: 10 }}
            name="csv"
            onBlur={bulkFormik.handleBlur}
            onChange={event => {
              setBulkServerErrors(new Map());
              void bulkFormik.handleChange(event);
            }}
            placeholder={'2026-12-25, Christmas Day'}
            value={bulkFormik.values.csv}
          />
          {bulkFormik.touched.csv && bulkFormik.errors.csv && (
            <p className="mt-1 text-sm text-red-600" role="alert">
              {bulkFormik.errors.csv}
            </p>
          )}
          <label className="mt-3 inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-brand-active">
            <UploadOutlined />
            Upload CSV
            <input
              accept=".csv,text/csv"
              className="sr-only"
              onChange={event => {
                void onBulkFileChange(event);
              }}
              type="file"
            />
          </label>

          <div className="mt-4 overflow-x-auto">
            {bulkRows.length > 0 ? (
              <Table<BulkPreviewRow>
                columns={[
                  { title: 'Line', dataIndex: 'line', width: 70 },
                  { title: 'Date', dataIndex: 'date', width: 130 },
                  { title: 'Holiday', dataIndex: 'name' },
                  {
                    title: 'Row error',
                    dataIndex: 'error',
                    render: (error?: string) =>
                      error ? (
                        <span className="text-xs text-red-600">{error}</span>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      ),
                  },
                  {
                    title: 'Status',
                    key: 'status',
                    render: (_, row) =>
                      row.error ? (
                        <Tooltip title={row.error}>
                          <Tag color="red">Invalid</Tag>
                        </Tooltip>
                      ) : (
                        <Tag color="green">Ready</Tag>
                      ),
                  },
                ]}
                dataSource={bulkRows}
                pagination={false}
                rowKey="line"
                size="small"
              />
            ) : (
              <p className="py-4 text-sm text-slate-500">
                The parsed row preview will appear here.
              </p>
            )}
          </div>
        </form>
      </Modal>
    </div>
  );
}
