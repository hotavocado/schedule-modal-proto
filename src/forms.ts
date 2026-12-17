// What each iteration's form holds, and the schedule it saves. A new modal opens Not recurring, All day, No end date: the
// most collapsed state the frames show (Iteration 4's first Not recurring frame), only a start date. Every other value
// is the frames' example (Wed 16 Dec 2026 07:30 to Sun 27 Dec 2026, Mon and Thu), so turning a control on shows it.
// Validation returns the words the modal shows.
import { DAY_MS, addDays, atTime, clockLengthMs, dateStr, lengthOf, minutesOf, type DateStr, type Recurrence, type TimeStr } from './model';

// ---- Iteration 3: a recurring window is a start and end time, so it can never pass 24 hours -------------------------

export interface Form3 {
  recurring: boolean;
  // Not recurring
  oAllDay: boolean;
  oStartDate: DateStr;
  oStartTime: TimeStr;
  oNoEnd: boolean;
  oEndDate: DateStr;
  oEndTime: TimeStr;
  // Recurring
  every: number;
  unit: 'day' | 'week';
  weekdays: number[];
  pNoEnd: boolean;
  pStart: DateStr;
  pEnd: DateStr;
  wAllDay: boolean;
  wStart: TimeStr;
  wEnd: TimeStr;
}

export const form3Default = (): Form3 => ({
  recurring: false,
  oAllDay: true, oStartDate: '2026-12-16', oStartTime: '07:30', oNoEnd: true, oEndDate: '2026-12-27', oEndTime: '08:00',
  every: 1, unit: 'week', weekdays: [0, 3],
  pNoEnd: false, pStart: '2026-12-16', pEnd: '2026-12-27',
  wAllDay: false, wStart: '07:30', wEnd: '22:00',
});

export function build3(f: Form3): { errors: string[]; recurrence: Recurrence | null } {
  const errors: string[] = [];
  if (!f.recurring) {
    const start = atTime(f.oStartDate, f.oAllDay ? '00:00' : f.oStartTime);
    const end = f.oNoEnd ? null : f.oAllDay ? addDays(atTime(f.oEndDate), 1) : atTime(f.oEndDate, f.oEndTime);
    if (end && +end <= +start) errors.push(f.oAllDay ? 'End date must be on or after the start date.' : 'Ends must be after Starts.');
    return { errors, recurrence: errors.length ? null : { kind: 'once', start, end } };
  }
  if (!Number.isInteger(f.every) || f.every < 1) errors.push('Repeat once every must be a whole number, 1 or more.');
  if (f.unit === 'week' && !f.weekdays.length) errors.push('Choose at least one day of the week.');
  if (!f.pNoEnd && f.pEnd < f.pStart) errors.push('End date must be on or after the start date.');
  if (errors.length) return { errors, recurrence: null };
  return {
    errors,
    recurrence: {
      kind: 'recurring',
      periodStart: atTime(f.pStart),
      // The availability period runs through the end of its end date.
      periodEnd: f.pNoEnd ? null : addDays(atTime(f.pEnd), 1),
      every: f.every,
      unit: f.unit,
      weekdays: f.unit === 'week' ? f.weekdays : [],
      anchor: f.pStart,
      startTime: f.wAllDay ? '00:00' : f.wStart,
      // An earlier end time is on the next day: at most 24 hours, by construction.
      lengthMs: f.wAllDay ? DAY_MS : clockLengthMs(f.wStart, f.wEnd),
    },
  };
}

/** "(Next day)" when the end time is earlier than (or equal to) the start: Iteration 3's only way past midnight. */
export const nextDay = (start: TimeStr, end: TimeStr) => (minutesOf(end) <= minutesOf(start) ? '(Next day)' : undefined);

// ---- Iteration 4: a window has its own length, any number of days, repeating inside the period ----------------------

export const REPEATS = ['1 day', '2 days', '3 days', '1 week', '2 weeks'] as const;
export type Repeat = (typeof REPEATS)[number];
export const parseRepeat = (r: Repeat) => ({ every: Number(r.split(' ')[0]), unit: (r.includes('week') ? 'week' : 'day') as 'day' | 'week' });

export interface Form4 {
  recurring: boolean;
  // Availability period (the whole window when not recurring)
  pAllDay: boolean;
  pStartDate: DateStr;
  pStartTime: TimeStr;
  pNoEnd: boolean;
  pEndDate: DateStr;
  pEndTime: TimeStr;
  repeat: Repeat;
  // Repeating by days: the first window, by date and time
  fAllDay: boolean;
  fStartDate: DateStr;
  fStartTime: TimeStr;
  fEndDate: DateStr;
  fEndTime: TimeStr;
  // Repeating by weeks: a start time on chosen days, and an end that may be days later
  weekdays: number[];
  wAllDay: boolean;
  wStart: TimeStr;
  over24: boolean;
  daysAfter: number;
  wEnd: TimeStr;
}

export const form4Default = (): Form4 => ({
  recurring: false,
  pAllDay: true, pStartDate: '2026-12-16', pStartTime: '07:30', pNoEnd: true, pEndDate: '2026-12-27', pEndTime: '08:00',
  repeat: '1 week',
  fAllDay: false, fStartDate: '2026-12-16', fStartTime: '07:30', fEndDate: '2026-12-18', fEndTime: '08:00',
  weekdays: [0, 3], wAllDay: false, wStart: '07:30', over24: true, daysAfter: 2, wEnd: '08:00',
});

/** The most "Days after start" the field offers, and the most Save accepts. */
export const MAX_DAYS_AFTER = 30;

/** How long each weekly window lasts. */
export function weeklyLengthMs(f: Form4): number {
  if (f.wAllDay) return (f.over24 ? f.daysAfter + 1 : 1) * DAY_MS;
  if (!f.over24) return clockLengthMs(f.wStart, f.wEnd);
  return f.daysAfter * DAY_MS + (minutesOf(f.wEnd) - minutesOf(f.wStart)) * 60_000;
}

export function build4(f: Form4): { errors: string[]; recurrence: Recurrence | null } {
  const errors: string[] = [];
  const start = atTime(f.pStartDate, f.pAllDay ? '00:00' : f.pStartTime);
  const end = f.pNoEnd ? null : f.pAllDay ? addDays(atTime(f.pEndDate), 1) : atTime(f.pEndDate, f.pEndTime);
  if (end && +end <= +start) errors.push(f.pAllDay ? 'End date must be on or after the start date.' : 'Ends must be after Starts.');
  if (!f.recurring) return { errors, recurrence: errors.length ? null : { kind: 'once', start, end } };

  const { every, unit } = parseRepeat(f.repeat);
  if (unit === 'day') {
    const fStart = atTime(f.fStartDate, f.fAllDay ? '00:00' : f.fStartTime);
    // All day runs to the end of the end date.
    const lengthMs = f.fAllDay ? lengthOf(f.fStartDate, '00:00', f.fEndDate, '00:00') + DAY_MS : lengthOf(f.fStartDate, f.fStartTime, f.fEndDate, f.fEndTime);
    if (lengthMs <= 0) errors.push(f.fAllDay ? 'The first window must end on or after the day it starts.' : 'The first window must end after it starts.');
    if (+fStart < +start || (end && +fStart >= +end)) errors.push('The first window must start inside the availability period.');
    if (errors.length) return { errors, recurrence: null };
    return {
      errors,
      recurrence: { kind: 'recurring', periodStart: start, periodEnd: end, every, unit, weekdays: [], anchor: f.fStartDate, startTime: f.fAllDay ? '00:00' : f.fStartTime, lengthMs },
    };
  }
  if (!f.weekdays.length) errors.push('Choose at least one day for the window to start on.');
  if (f.over24 && (!Number.isInteger(f.daysAfter) || f.daysAfter < 1 || f.daysAfter > MAX_DAYS_AFTER)) errors.push(`Days after start must be a whole number from 1 to ${MAX_DAYS_AFTER}.`);
  else if (f.over24 && !f.wAllDay && weeklyLengthMs(f) <= DAY_MS) {
    errors.push('With Greater than 24-hour window on, the window must end more than 24 hours after it starts: raise Days after start or the end time.');
  }
  if (errors.length) return { errors, recurrence: null };
  return {
    errors,
    recurrence: { kind: 'recurring', periodStart: start, periodEnd: end, every, unit, weekdays: f.weekdays, anchor: dateStr(start), startTime: f.wAllDay ? '00:00' : f.wStart, lengthMs: weeklyLengthMs(f) },
  };
}
