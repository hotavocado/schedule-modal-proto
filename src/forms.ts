// What each iteration's form holds, and the schedule it saves. Every default is the plainest state, never the frames'
// example values (Mike, dm-alisse 177211): a new modal opens Not recurring, All day, No end date, so the only field is
// a start date; Recurring opens every 1 day, All day, No end date (frame 4571:12897, "Available all day, every day."),
// with Greater than 24-hour window off, Days after start empty and no weekdays chosen. Dates start on START, the day
// the calendar opens on; a time a control reveals is 00:00 to 23:59 of that day. Validation returns the words the modal
// shows.
import { DAY_MS, addDays, atTime, clockLengthMs, dateStr, lengthOf, minutesOf, type DateStr, type Recurrence, type TimeStr } from './model';

/** The day every default date is on: the day the calendar opens on (the frames' Wed 16 Dec 2026). */
export const START: DateStr = '2026-12-16';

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
  oAllDay: true, oStartDate: START, oStartTime: '00:00', oNoEnd: true, oEndDate: START, oEndTime: '23:59',
  every: 1, unit: 'day', weekdays: [],
  pNoEnd: true, pStart: START, pEnd: START,
  wAllDay: true, wStart: '00:00', wEnd: '23:59',
});

export function build3(f: Form3): { errors: string[]; recurrence: Recurrence | null } {
  const errors: string[] = [];
  if (!f.recurring) {
    const start = atTime(f.oStartDate, f.oAllDay ? '00:00' : f.oStartTime);
    const end = f.oNoEnd ? null : f.oAllDay ? addDays(atTime(f.oEndDate), 1) : atTime(f.oEndDate, f.oEndTime);
    if (end && +end <= +start) errors.push(f.oAllDay ? 'End date must be on or after the start date.' : 'Ends must be after Starts.');
    return { errors, recurrence: errors.length ? null : { kind: 'once', start, end, allDay: f.oAllDay } };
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
      allDay: f.wAllDay,
    },
  };
}

/** "(Next day)" when the end time is earlier than (or equal to) the start: Iteration 3's only way past midnight. */
export const nextDay = (start: TimeStr, end: TimeStr) => (minutesOf(end) <= minutesOf(start) ? '(Next day)' : undefined);

// ---- Iteration 4: a window has its own length, any number of days, repeating inside the period ----------------------

/** The Unit dropdown's text for each value: the values stay 'day' and 'week' (Mike, dm-alisse 178080). */
export const UNIT_LABELS: Record<'day' | 'week', string> = { day: 'day(s)', week: 'week(s)' };
/** An option's text: its label where one is given, else the value itself. */
export const optionText = (o: string, labels?: Record<string, string>) => labels?.[o] ?? o;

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
  pAllDay: true, pStartDate: START, pStartTime: '00:00', pNoEnd: true, pEndDate: START, pEndTime: '23:59',
  repeat: '1 day',
  fAllDay: true, fStartDate: START, fStartTime: '00:00', fEndDate: START, fEndTime: '23:59',
  // Days after start stays empty until Greater than 24-hour window is turned on.
  weekdays: [], wAllDay: true, wStart: '00:00', over24: false, daysAfter: NaN, wEnd: '23:59',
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
  if (!f.recurring) return { errors, recurrence: errors.length ? null : { kind: 'once', start, end, allDay: f.pAllDay } };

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
      recurrence: { kind: 'recurring', periodStart: start, periodEnd: end, every, unit, weekdays: [], anchor: f.fStartDate, startTime: f.fAllDay ? '00:00' : f.fStartTime, lengthMs, allDay: f.fAllDay },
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
    recurrence: { kind: 'recurring', periodStart: start, periodEnd: end, every, unit, weekdays: f.weekdays, anchor: dateStr(start), startTime: f.wAllDay ? '00:00' : f.wStart, lengthMs: weeklyLengthMs(f), allDay: f.wAllDay },
  };
}
