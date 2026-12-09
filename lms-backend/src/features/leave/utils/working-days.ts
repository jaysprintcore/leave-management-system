export type LeavePreviewDayType = 'FULL' | 'HALF_FIRST' | 'HALF_SECOND';

export interface ExcludedLeaveDate {
  date: string;
  reason: 'WEEKEND' | 'HOLIDAY';
  name?: string;
}

export interface WorkingDayCalculation {
  workingDays: number;
  excluded: ExcludedLeaveDate[];
}

export function calculateWorkingDays(
  startDate: string,
  endDate: string,
  holidays: ReadonlyMap<string, string>,
  dayType: LeavePreviewDayType = 'FULL',
): WorkingDayCalculation {
  let fullDays = 0;
  const excluded: ExcludedLeaveDate[] = [];

  for (
    let timestamp = Date.parse(`${startDate}T00:00:00.000Z`);
    timestamp <= Date.parse(`${endDate}T00:00:00.000Z`);
    timestamp += 24 * 60 * 60 * 1000
  ) {
    const date = new Date(timestamp);
    const isoDate = date.toISOString().slice(0, 10);
    const weekday = date.getUTCDay();

    if (weekday === 0 || weekday === 6) {
      excluded.push({ date: isoDate, reason: 'WEEKEND' });
      continue;
    }

    const holidayName = holidays.get(isoDate);
    if (holidayName !== undefined) {
      excluded.push({ date: isoDate, reason: 'HOLIDAY', name: holidayName });
      continue;
    }

    fullDays += 1;
  }

  return {
    workingDays: dayType === 'FULL' ? fullDays : fullDays > 0 ? 0.5 : 0,
    excluded,
  };
}
