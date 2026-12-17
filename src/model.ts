// The schedule each modal saves, and the availability windows it opens on the calendar.
// Both iterations save the same shape; what differs is what their forms can express (see Modal3 and Modal4).

export const DAY_MS = 24 * 60 * 60 * 1000;
export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

/** A calendar date, local time, as YYYY-MM-DD (what <input type="date"> holds). */
export type DateStr = string;
/** A time of day, as HH:MM (what <input type="time"> holds). */
export type TimeStr = string;

export type Recurrence =
  /**
   * One continuous window. `end` null: open with no end date. `allDay`: the form's All day toggle, which only the form
   * knows (a timed 00:00 to 00:00 window has the same endpoints); absent on events saved before it was kept.
   */
  | { kind: 'once'; start: Date; end: Date | null; allDay?: boolean }
  /**
   * A window of `lengthMs` that opens at each occurrence's `startTime`, inside the availability period. The length is
   * on the clock, not elapsed: a 24 h window from midnight ends at the next midnight, across a DST change too. Occurrences
   * are every `every` days, or every `every` weeks on `weekdays` (0 = Mon). `anchor` is the first occurrence's date.
   */
  | {
      kind: 'recurring';
      periodStart: Date;
      periodEnd: Date | null;
      every: number;
      unit: 'day' | 'week';
      weekdays: number[];
      anchor: DateStr;
      startTime: TimeStr;
      lengthMs: number;
      /** The form's All day toggle, as on 'once'. */
      allDay?: boolean;
    };

export interface ScheduleEvent {
  id: string;
  activity: string;
  submissionLimit: string;
  /** Which modal made it. */
  iteration: 3 | 4;
  recurrence: Recurrence;
  /** Whatever the modal's form held, so editing reopens it as it was saved. */
  form: unknown;
}

export interface Span {
  start: Date;
  end: Date;
}

export const atTime = (date: DateStr, time: TimeStr = '00:00'): Date => {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm);
};
export const minutesOf = (t: TimeStr) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, d.getHours(), d.getMinutes());
export const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
/** A local date and time read as if it were UTC: differences between two are on the clock, with no DST hour. */
const wall = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes());
/** The local time `ms` later on the clock: 24 h from midnight is the next midnight, whatever DST does that day. */
export const addWall = (d: Date, ms: number) => {
  const u = new Date(wall(d) + ms);
  return new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate(), u.getUTCHours(), u.getUTCMinutes());
};
/** How far apart two local times are on the clock. */
export const wallMs = (a: Date, b: Date) => wall(b) - wall(a);
/**
 * How long a window the form names is, on the clock, read straight from its date and time strings. Never measure a
 * length from Dates: a time in a skipped DST hour has already been moved by the time it is a Date.
 */
export const lengthOf = (startDate: DateStr, startTime: TimeStr, endDate: DateStr, endTime: TimeStr) => {
  const at = (date: DateStr, time: TimeStr) => {
    const [y, m, d] = date.split('-').map(Number);
    const [hh, mm] = time.split(':').map(Number);
    return Date.UTC(y, m - 1, d, hh, mm);
  };
  return at(endDate, endTime) - at(startDate, startTime);
};
export const dateStr = (d: Date): DateStr =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** Monday-based weekday: 0 = Mon ... 6 = Sun. */
export const weekday = (d: Date) => (d.getDay() + 6) % 7;
export const startOfWeek = (d: Date) => addDays(startOfDay(d), -weekday(d));

/** A time window from start to end on the clock: an earlier (or equal) end is on the next day, so 1 min to 24 h. */
export const clockLengthMs = (start: TimeStr, end: TimeStr) => {
  let m = minutesOf(end) - minutesOf(start);
  if (m <= 0) m += 24 * 60;
  return m * 60 * 1000;
};

/**
 * Merges spans that overlap: overlapping windows stay continuously available. Spans that only touch stay apart, so an
 * all-day window that recurs daily is one rectangle per day, not one long bar (Mike, dm-alisse 178066).
 */
export function merge(spans: Span[]): Span[] {
  const s = [...spans].sort((a, b) => +a.start - +b.start);
  const out: Span[] = [];
  for (const x of s) {
    const last = out.at(-1);
    if (last && +x.start < +last.end) {
      if (+x.end > +last.end) last.end = x.end;
    } else out.push({ start: x.start, end: x.end });
  }
  return out;
}

/** The windows a schedule opens between `from` and `to`, clipped to that range and merged. */
export function windowsIn(r: Recurrence, from: Date, to: Date): Span[] {
  const clip = (s: Span): Span | null => {
    const start = new Date(Math.max(+s.start, +from));
    const end = new Date(Math.min(+s.end, +to));
    return +end > +start ? { start, end } : null;
  };
  if (r.kind === 'once') {
    const s = clip({ start: r.start, end: r.end ?? to });
    return s ? [s] : [];
  }
  const out: Span[] = [];
  const periodEnd = r.periodEnd ?? to;
  const anchor = atTime(r.anchor);
  // Occurrences that can still be open at `from` started at most lengthMs before it.
  const first = new Date(Math.max(+anchor, +startOfDay(new Date(+from - r.lengthMs - DAY_MS))));
  for (let day = startOfDay(first); +day <= +to; day = addDays(day, 1)) {
    if (!occurs(r, anchor, day)) continue;
    const start = atTime(dateStr(day), r.startTime);
    const w = { start, end: addWall(start, r.lengthMs) };
    // Recurring windows are limited to the availability period.
    const inPeriod = { start: new Date(Math.max(+w.start, +r.periodStart)), end: new Date(Math.min(+w.end, +periodEnd)) };
    if (+inPeriod.end <= +inPeriod.start) continue;
    const c = clip(inPeriod);
    if (c) out.push(c);
  }
  return merge(out);
}

/** How far past a range a schedule with no end date is followed, to find where a window that runs on into it ends. */
export const REACH_DAYS = 400;

/**
 * The whole windows (not clipped to the range) a schedule opens that touch `from` to `to`, each with `noEnd` when it
 * runs on with no end date. Windows never start before the schedule does, and never end after its end date, so the
 * search runs from one to the other; only a schedule with no end date needs a horizon, REACH_DAYS past `to`.
 */
export function wholeWindowsIn(r: Recurrence, from: Date, to: Date): { span: Span; noEnd: boolean }[] {
  const start = r.kind === 'once' ? r.start : r.periodStart;
  const end = r.kind === 'once' ? r.end : r.periodEnd;
  const horizon = end ?? addDays(to, REACH_DAYS);
  return windowsIn(r, start, horizon)
    .filter((w) => +w.start < +to && +w.end > +from)
    .map((span) => ({ span, noEnd: end === null && +span.end >= +horizon }));
}

/**
 * A window cut at each local midnight into one piece per day of `days`, as hours from that day's midnight (0 to 24).
 * Hours are read off the clock, so on a DST day 09:00 is still at 9.
 */
export function splitByDay(w: Span, days: Date[]): { day: number; from: number; to: number }[] {
  const hourOf = (t: number, d: Date) => (t === +addDays(d, 1) ? 24 : wallMs(d, new Date(t)) / 3_600_000);
  return days.flatMap((d, day) => {
    const s = Math.max(+w.start, +d);
    const t = Math.min(+w.end, +addDays(d, 1));
    return t > s ? [{ day, from: hourOf(s, d), to: hourOf(t, d) }] : [];
  });
}

/**
 * Whether a schedule's windows are all day: the form's toggle, kept on the recurrence. An event saved before the toggle was
 * kept has none, and only for it is midnight to midnight read as all day (codex sched-r1s P1: a timed 00:00 to 00:00
 * window has the same endpoints as an all-day one, so the endpoints cannot tell them apart).
 */
export const isAllDay = (r: Recurrence, w: Span) =>
  r.allDay ?? (w.start.getHours() + w.start.getMinutes() === 0 && w.end.getHours() + w.end.getMinutes() === 0);

/**
 * What a month row draws for one window (Mike, dm-alisse 178066 and 178073). An all-day window is a bar in each day it
 * covers, so all day every day is one bar per day. A timed window longer than 24 h on the clock is one bar across the
 * days it covers, since there the length is the point. Any other timed window, one that crosses midnight included, is a
 * dot on the day it starts, and nothing in a week it only runs into: a bar across two days read as longer than 24 h.
 */
export function monthPieces(w: Span, days: Date[], allDay: boolean): { from: number; to: number; bar: boolean }[] {
  const pieces = splitByDay(w, days);
  if (allDay) return pieces.map(({ day }) => ({ from: day, to: day, bar: true }));
  if (wallMs(w.start, w.end) > DAY_MS) return pieces.length ? [{ from: pieces[0].day, to: pieces.at(-1)!.day, bar: true }] : [];
  const day = days.findIndex((d) => d.toDateString() === w.start.toDateString());
  return day < 0 ? [] : [{ from: day, to: day, bar: false }];
}

/**
 * Lanes for a month row: each item covers days `from` to `to` (inclusive) and gets the lowest lane free on all of
 * them. Earlier items go first, and on the same day the longer one, so a multi-day bar sits above that day's labels.
 */
export function packLanes(items: { from: number; to: number }[]): number[] {
  const order = items.map((_, i) => i).sort((a, b) => items[a].from - items[b].from || items[b].to - items[a].to);
  const laneEnds: number[] = [];
  const lanes: number[] = new Array(items.length);
  for (const i of order) {
    let l = laneEnds.findIndex((end) => end < items[i].from);
    if (l < 0) l = laneEnds.length;
    laneEnds[l] = items[i].to;
    lanes[i] = l;
  }
  return lanes;
}

/** The Mon-Sun weeks a month's grid shows: from the week holding the 1st to the week holding its last day. */
export function monthWeeks(month: Date): Date[] {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const last = new Date(month.getFullYear(), month.getMonth() + 1, 0);
  const out: Date[] = [];
  for (let w = startOfWeek(first); +w <= +last; w = addDays(w, 7)) out.push(w);
  return out;
}

function occurs(r: Extract<Recurrence, { kind: 'recurring' }>, anchor: Date, day: Date): boolean {
  if (+day < +startOfDay(anchor)) return false;
  if (r.unit === 'day') {
    const n = Math.round((+startOfDay(day) - +startOfDay(anchor)) / DAY_MS);
    return n % r.every === 0;
  }
  if (!r.weekdays.includes(weekday(day))) return false;
  const weeks = Math.round((+startOfWeek(day) - +startOfWeek(anchor)) / (7 * DAY_MS));
  return weeks % r.every === 0;
}

const MONTH_WORDS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
/** A month typed as its three-letter abbreviation or its full name, any case; -1 for anything else. */
const monthOf = (word: string) => {
  const w = word.toLowerCase();
  return MONTH_WORDS.findIndex((m) => m === w || m.slice(0, 3) === w);
};
/**
 * A date typed into a date field: the design's own "Wed, 16 Dec 2026" (the weekday is optional and not checked; the
 * month is its abbreviation or full name), or 2026-12-16 (two-digit month and day). Null when it is neither, or names
 * a day the month does not have.
 */
export function parseDateStr(text: string): DateStr | null {
  const t = text.trim();
  let y: number, m: number, d: number;
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  const named = /^(?:[a-z]+,?\s+)?(\d{1,2})\s+([a-z]+),?\s+(\d{4})$/i.exec(t);
  if (iso) [y, m, d] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
  else if (named && monthOf(named[2]) >= 0) [y, m, d] = [Number(named[3]), monthOf(named[2]) + 1, Number(named[1])];
  else return null;
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d ? dateStr(date) : null;
}
/** A time typed into a time field: 24-hour HH:MM (one-digit hours too), with the design's "(Next day)" ignored. */
export function parseTimeStr(text: string): TimeStr | null {
  const hm = /^(\d{1,2}):(\d{2})(?:\s*\(next day\))?$/i.exec(text.trim());
  if (!hm || Number(hm[1]) > 23 || Number(hm[2]) > 59) return null;
  return `${hm[1].padStart(2, '0')}:${hm[2]}`;
}

const fmtTime = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
export const fmtDate = (d: Date) =>
  d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).replace(/^(\w+) /, '$1, ');
export const fmtDateStr = (s: DateStr) => (s ? fmtDate(atTime(s)) : '');

/** An end at midnight is the end of the day before ("through Sun, 27 Dec"); any other end is a date and a time. */
const fmtEnd = (d: Date) => (d.getHours() === 0 && d.getMinutes() === 0 ? `end of ${fmtDate(addDays(d, -1))}` : `${fmtDate(d)} ${fmtTime(d)}`);
const fmtStart = (d: Date) => (d.getHours() === 0 && d.getMinutes() === 0 ? fmtDate(d) : `${fmtDate(d)} ${fmtTime(d)}`);

/** One line a reader can check the calendar against. */
export function describe(r: Recurrence): string {
  if (r.kind === 'once') return `Once: ${fmtStart(r.start)} → ${r.end ? fmtEnd(r.end) : 'no end date'}`;
  const hours = r.lengthMs / 3_600_000;
  const len = hours % 24 === 0 ? `${hours / 24} day${hours === 24 ? '' : 's'}` : `${+hours.toFixed(2)} h`;
  const every = r.unit === 'day' ? `every ${r.every === 1 ? 'day' : `${r.every} days`}` : `every ${r.every === 1 ? 'week' : `${r.every} weeks`} on ${r.weekdays.map((d) => WEEKDAYS[d]).join(', ')}`;
  return `${every}, from ${r.startTime} for ${len}; ${fmtStart(r.periodStart)} → ${r.periodEnd ? fmtEnd(r.periodEnd) : 'no end date'}`;
}

/** "Mon 07:30–Wed 08:00; Thu 07:30–Sat 08:00": each selected day's window, as Iteration 4's weekly summary reads. */
export function weeklySummary(weekdays: number[], startTime: TimeStr, lengthMs: number): string {
  const startMin = minutesOf(startTime);
  return [...weekdays]
    .sort((a, b) => a - b)
    .map((d) => {
      const endMin = startMin + lengthMs / 60_000;
      const endDay = (d + Math.floor(endMin / (24 * 60))) % 7;
      const em = ((endMin % (24 * 60)) + 24 * 60) % (24 * 60);
      const end = `${String(Math.floor(em / 60)).padStart(2, '0')}:${String(em % 60).padStart(2, '0')}`;
      return endDay === d && lengthMs < DAY_MS ? `${WEEKDAYS[d]} ${startTime}–${end}` : `${WEEKDAYS[d]} ${startTime}–${WEEKDAYS[endDay]} ${end}`;
    })
    .join('; ');
}
