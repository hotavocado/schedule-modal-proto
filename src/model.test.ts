// The window rules, on the frames' own example values (Wed 16 Dec 2026 to Sun 27 Dec 2026, Mon and Thu). rec3 and rec4
// are the recurring frames: the modal itself opens Not recurring, All day, No end date.
// The DST cases need a zone that has DST; the dates below are New York's 2027 changes (14 Mar, 7 Nov).
process.env.TZ = 'America/New_York';
import { describe, expect, it } from 'vitest';
import { UNIT_LABELS, build3, build4, form3Default, form4Default, optionText, type Form3, type Form4 } from './forms';
import { addDays, isAllDay, monthPieces, monthWeeks, packLanes, parseDateStr, parseTimeStr, splitByDay, weeklySummary, wholeWindowsIn, windowsIn, type Recurrence } from './model';

const d = (day: number, h = 0, m = 0) => new Date(2026, 11, day, h, m);
const spans = (r: Recurrence | null, from = d(14), to = d(28)) => windowsIn(r!, from, to).map((s) => [s.start.toString(), s.end.toString()]);
const span = (a: Date, b: Date) => [a.toString(), b.toString()];
/** The frames' example values: the recurring cases below are written against them. They are not the defaults. */
const rec3 = (): Form3 => ({
  ...form3Default(), recurring: true,
  oAllDay: false, oStartTime: '07:30', oNoEnd: false, oEndDate: '2026-12-27', oEndTime: '08:00',
  unit: 'week', weekdays: [0, 3], pNoEnd: false, pEnd: '2026-12-27', wAllDay: false, wStart: '07:30', wEnd: '22:00',
});
const rec4 = (): Form4 => ({
  ...form4Default(), recurring: true,
  pAllDay: false, pStartTime: '07:30', pNoEnd: false, pEndDate: '2026-12-27', pEndTime: '08:00', repeat: '1 week',
  fAllDay: false, fStartTime: '07:30', fEndDate: '2026-12-18', fEndTime: '08:00',
  weekdays: [0, 3], wAllDay: false, wStart: '07:30', over24: true, daysAfter: 2, wEnd: '08:00',
});

describe('a new modal', () => {
  it('opens Not recurring, All day, No end date in both iterations: open from Wed 16 Dec 00:00 with no end', () => {
    for (const r of [build3(form3Default()).recurrence, build4(form4Default()).recurrence]) expect(r).toEqual({ kind: 'once', start: d(16), end: null, allDay: true });
  });
  it('holds no example value anywhere: every field, the hidden ones included', () => {
    expect(form3Default()).toEqual({
      recurring: false,
      oAllDay: true, oStartDate: '2026-12-16', oStartTime: '00:00', oNoEnd: true, oEndDate: '2026-12-16', oEndTime: '23:59',
      every: 1, unit: 'day', weekdays: [],
      pNoEnd: true, pStart: '2026-12-16', pEnd: '2026-12-16',
      wAllDay: true, wStart: '00:00', wEnd: '23:59',
    });
    expect(form4Default()).toEqual({
      recurring: false,
      pAllDay: true, pStartDate: '2026-12-16', pStartTime: '00:00', pNoEnd: true, pEndDate: '2026-12-16', pEndTime: '23:59',
      repeat: '1 day',
      fAllDay: true, fStartDate: '2026-12-16', fStartTime: '00:00', fEndDate: '2026-12-16', fEndTime: '23:59',
      weekdays: [], wAllDay: true, wStart: '00:00', over24: false, daysAfter: NaN, wEnd: '23:59',
    });
  });
});

describe('Recurring, as it first opens', () => {
  it('is every day, all day, no end, in both iterations: one window per day from Wed 16 Dec on, with nothing else chosen', () => {
    const f3 = { ...form3Default(), recurring: true };
    const f4 = { ...form4Default(), recurring: true };
    expect([f3.every, f3.unit, f3.weekdays, f3.wAllDay, f3.pNoEnd]).toEqual([1, 'day', [], true, true]);
    expect([f4.repeat, f4.fAllDay, f4.fStartDate, f4.fEndDate, f4.weekdays, f4.wAllDay, f4.over24, f4.daysAfter, f4.pAllDay, f4.pNoEnd]).toEqual(['1 day', true, '2026-12-16', '2026-12-16', [], true, false, NaN, true, true]);
    const daily = Array.from({ length: 12 }, (_, i) => span(d(16 + i), d(17 + i)));
    for (const r of [build3(f3).recurrence, build4(f4).recurrence]) expect(spans(r, d(14), d(28))).toEqual(daily);
  });
  it('switched to weekly, Save asks for a day; Greater than 24-hour window on, it asks for Days after start', () => {
    expect(build3({ ...form3Default(), recurring: true, unit: 'week' }).errors).toEqual(['Choose at least one day of the week.']);
    expect(build4({ ...form4Default(), recurring: true, repeat: '1 week' }).errors).toEqual(['Choose at least one day for the window to start on.']);
    expect(build4({ ...form4Default(), recurring: true, repeat: '1 week', weekdays: [2], over24: true }).errors).toEqual(['Days after start must be a whole number from 1 to 30.']);
  });
});

describe('Iteration 3', () => {
  it('weekly Mon and Thu 07:30-22:00 within 16-27 Dec opens Thu 17, Mon 21 and Thu 24', () => {
    expect(spans(build3(rec3()).recurrence)).toEqual([span(d(17, 7, 30), d(17, 22)), span(d(21, 7, 30), d(21, 22)), span(d(24, 7, 30), d(24, 22))]);
  });
  it('an earlier end time is on the next day, so the window is under 24 hours (07:30 to 05:00 is 21.5 h)', () => {
    const r = build3({ ...rec3(), wEnd: '05:00' }).recurrence!;
    expect(r.kind === 'recurring' && r.lengthMs).toBe(21.5 * 3_600_000);
    expect(spans(r)[0]).toEqual(span(d(17, 7, 30), d(18, 5)));
  });
  it('the period runs through the end of its end date', () => {
    const r = build3({ ...rec3(), unit: 'day', wAllDay: true }).recurrence!;
    // One window a day, the last ending at midnight after the end date, the 27th.
    expect(spans(r)).toEqual(Array.from({ length: 12 }, (_, i) => span(d(16 + i), d(17 + i))));
  });
  it('not recurring is one continuous window', () => {
    expect(spans(build3({ ...rec3(), recurring: false, oAllDay: false, oNoEnd: false }).recurrence)).toEqual([span(d(16, 7, 30), d(27, 8))]);
  });
  it('refuses an end before the start, and a week with no days', () => {
    expect(build3({ ...rec3(), recurring: false, oAllDay: false, oNoEnd: false, oEndDate: '2026-12-15' }).errors).toEqual(['Ends must be after Starts.']);
    expect(build3({ ...rec3(), weekdays: [] }).errors).toEqual(['Choose at least one day of the week.']);
  });
});

describe('Iteration 4', () => {
  it('weekly, over 24 h, 2 days after start at 08:00: Thu 17 07:30-Sat 19 08:00, Mon 21-Wed 23, Thu 24-Sat 26', () => {
    expect(spans(build4(rec4()).recurrence)).toEqual([span(d(17, 7, 30), d(19, 8)), span(d(21, 7, 30), d(23, 8)), span(d(24, 7, 30), d(26, 8))]);
    expect(weeklySummary([0, 3], '07:30', 48.5 * 3_600_000)).toBe('Mon 07:30–Wed 08:00; Thu 07:30–Sat 08:00');
  });
  it('a window the period cuts off ends with the period (Sun 27 08:00)', () => {
    const r = build4({ ...rec4(), weekdays: [5] }).recurrence!;
    expect(spans(r)).toEqual([span(d(19, 7, 30), d(21, 8)), span(d(26, 7, 30), d(27, 8))]);
  });
  it('daily with a first window of Wed 16 07:30 to Fri 18 08:00: the windows overlap and stay one continuous span', () => {
    const r = build4({ ...rec4(), repeat: '1 day' }).recurrence!;
    expect(spans(r)).toEqual([span(d(16, 7, 30), d(27, 8))]);
  });
  it('every 3 days with a 1-day first window leaves gaps', () => {
    const r = build4({ ...rec4(), repeat: '3 days', fEndDate: '2026-12-17' }).recurrence!;
    expect(spans(r)).toEqual([span(d(16, 7, 30), d(17, 8)), span(d(19, 7, 30), d(20, 8)), span(d(22, 7, 30), d(23, 8)), span(d(25, 7, 30), d(26, 8))]);
  });
  it('over 24 h must really be over 24 h', () => {
    expect(build4({ ...rec4(), daysAfter: 1, wEnd: '07:00' }).errors[0]).toMatch(/more than 24 hours/);
    expect(build4({ ...rec4(), daysAfter: 1, wEnd: '08:00' }).errors).toEqual([]);
  });
  it('refuses each invalid weekly state with its own words', () => {
    expect(build4({ ...rec4(), weekdays: [] }).errors).toEqual(['Choose at least one day for the window to start on.']);
    for (const daysAfter of [NaN, 0, 1.5, 31]) expect(build4({ ...rec4(), daysAfter }).errors).toEqual(['Days after start must be a whole number from 1 to 30.']);
    expect(build4({ ...rec4(), daysAfter: 30 }).errors).toEqual([]);
    expect(build4({ ...rec4(), pEndDate: '2026-12-15' }).errors).toEqual(['Ends must be after Starts.']);
    expect(build4({ ...rec4(), pAllDay: true, pEndDate: '2026-12-15' }).errors).toEqual(['End date must be on or after the start date.']);
  });
  it('the first daily window must start inside the period', () => {
    expect(build4({ ...rec4(), repeat: '1 day', fStartDate: '2026-12-15', fEndDate: '2026-12-15', fEndTime: '09:00' }).errors).toEqual(['The first window must start inside the availability period.']);
  });
  it('the same weekly window under Iteration 3 cannot pass 24 hours: its longest is 07:30 to 07:30 next day', () => {
    const r = build3({ ...rec3(), wEnd: '07:30' }).recurrence!;
    expect(r.kind === 'recurring' && r.lengthMs).toBe(24 * 3_600_000);
  });
});

describe('across a DST change and a week boundary', () => {
  const m = (month: number, day: number, h = 0, mm = 0) => new Date(2027, month - 1, day, h, mm);
  it('a weekly all-day window on the spring-forward Sunday ends at midnight, not 01:00', () => {
    const r = build3({ ...rec3(), weekdays: [6], wAllDay: true, pStart: '2027-03-08', pEnd: '2027-03-21' }).recurrence!;
    expect(spans(r, m(3, 8), m(3, 22))).toEqual([span(m(3, 14), m(3, 15)), span(m(3, 21), m(3, 22))]);
  });
  it('a window measured across the fall-back night keeps its clock length when it repeats (07:30 to 08:00 next day)', () => {
    const r = build4({ ...rec4(), repeat: '3 days', pStartDate: '2027-11-06', pEndDate: '2027-11-12', fStartDate: '2027-11-06', fEndDate: '2027-11-07' }).recurrence!;
    expect(spans(r, m(11, 6), m(11, 13))).toEqual([span(m(11, 6, 7, 30), m(11, 7, 8)), span(m(11, 9, 7, 30), m(11, 10, 8)), span(m(11, 12, 7, 30), m(11, 12, 8))]);
  });
  it('a first window ending in the skipped spring-forward hour keeps the length typed (01:30 to 02:30 is 1 h)', () => {
    const r = build4({ ...rec4(), repeat: '1 day', pStartDate: '2027-03-14', pStartTime: '00:00', pEndDate: '2027-03-17', fStartDate: '2027-03-14', fStartTime: '01:30', fEndDate: '2027-03-14', fEndTime: '02:30' }).recurrence!;
    expect(r.kind === 'recurring' && r.lengthMs).toBe(3_600_000);
    expect(spans(r, m(3, 15), m(3, 16))).toEqual([span(m(3, 15, 1, 30), m(3, 15, 2, 30))]);
  });
  it('the calendar cuts a window at each local midnight, and reads hours off the clock on a DST day', () => {
    const days = [0, 1, 2].map((i) => addDays(m(3, 13), i));
    expect(splitByDay({ start: m(3, 13, 22), end: m(3, 15, 2) }, days)).toEqual([
      { day: 0, from: 22, to: 24 },
      { day: 1, from: 0, to: 24 },
      { day: 2, from: 0, to: 2 },
    ]);
    expect(splitByDay({ start: m(3, 14, 9), end: m(3, 14, 10) }, days)).toEqual([{ day: 1, from: 9, to: 10 }]);
  });
  it("a window that opened in the week before shows from Monday's midnight", () => {
    const r = build4({ ...rec4(), weekdays: [6], wStart: '22:00', daysAfter: 2, wEnd: '22:00' }).recurrence!;
    expect(spans(r, d(21), d(28))).toEqual([span(d(21), d(22, 22))]);
  });
});

describe('month view', () => {
  it('December 2026 shows five Mon-Sun weeks, from Mon 30 Nov to the week of Thu 31 Dec', () => {
    expect(monthWeeks(d(16)).map((w) => w.toDateString())).toEqual(['Mon Nov 30 2026', 'Mon Dec 07 2026', 'Mon Dec 14 2026', 'Mon Dec 21 2026', 'Mon Dec 28 2026']);
  });
  it('a month that starts on a Monday starts its grid there (February 2027: four weeks)', () => {
    expect(monthWeeks(new Date(2027, 1, 10)).map((w) => w.toDateString())).toEqual(['Mon Feb 01 2027', 'Mon Feb 08 2027', 'Mon Feb 15 2027', 'Mon Feb 22 2027']);
  });
  it('a window longer than the no-end horizon keeps its real start and end, and only a schedule with no end date reads no end', () => {
    const long: Recurrence = { kind: 'once', start: new Date(2026, 0, 1), end: new Date(2028, 11, 31) };
    const [w] = wholeWindowsIn(long, new Date(2027, 0, 4), new Date(2027, 0, 11));
    expect([w.span.start.toDateString(), w.span.end.toDateString(), w.noEnd]).toEqual(['Thu Jan 01 2026', 'Sun Dec 31 2028', false]);
    const open: Recurrence = { kind: 'once', start: new Date(2026, 0, 1), end: null };
    const [o] = wholeWindowsIn(open, new Date(2027, 0, 4), new Date(2027, 0, 11));
    expect([o.span.start.toDateString(), o.noEnd]).toEqual(['Thu Jan 01 2026', true]);
    // A weekly window that ends before the range is not in it; the one that runs into the range is, whole.
    const weekly = build4({ ...rec4(), weekdays: [6], wStart: '22:00', daysAfter: 2, wEnd: '22:00' }).recurrence!;
    expect(wholeWindowsIn(weekly, d(21), d(28)).map((x) => [x.span.start.toString(), x.span.end.toString(), x.noEnd])).toEqual([[d(20, 22).toString(), d(22, 22).toString(), false]]);
  });
  it('a recurring all-day schedule is one window per day; a one-off all-day event over several days stays one window (Mike, dm-alisse 178066)', () => {
    const daily = build3({ ...form3Default(), recurring: true }).recurrence!;
    const week = wholeWindowsIn(daily, d(21), d(28)).map((x) => [x.span.start.toString(), x.span.end.toString()]);
    expect(week).toEqual(Array.from({ length: 7 }, (_, i) => span(d(21 + i), d(22 + i))));
    const once: Recurrence = { kind: 'once', start: d(21), end: d(24) };
    expect(wholeWindowsIn(once, d(21), d(28)).map((x) => [x.span.start.toString(), x.span.end.toString()])).toEqual([span(d(21), d(24))]);
  });
  it('month pieces: all day is a bar in each day, a timed window over 24 h one bar, any other a dot on its start day (Mike, dm-alisse 178073)', () => {
    const week = Array.from({ length: 7 }, (_, i) => d(21 + i));
    const at = (a: Date, b: Date, allDay = a.getHours() + a.getMinutes() + b.getHours() + b.getMinutes() === 0) => monthPieces({ start: a, end: b }, week, allDay);
    // All day: one day, and three days (Mon-Wed) as three one-day bars.
    expect(at(d(22), d(23))).toEqual([{ from: 1, to: 1, bar: true }]);
    expect(at(d(21), d(24))).toEqual([0, 1, 2].map((i) => ({ from: i, to: i, bar: true })));
    // Crosses midnight, 10 h: a dot on Tue, its start day, not a bar into Wed.
    expect(at(d(22, 22), d(23, 8))).toEqual([{ from: 1, to: 1, bar: false }]);
    // Exactly 24 h from 07:30: still a dot on its start day.
    expect(at(d(22, 7, 30), d(23, 7, 30))).toEqual([{ from: 1, to: 1, bar: false }]);
    // Started Sun 20th, the week before: nothing this week.
    expect(at(d(20, 22), d(21, 6))).toEqual([]);
    // Over 24 h (Thu 07:30 to Sat 08:00): one bar across Thu-Sat.
    expect(at(d(24, 7, 30), d(26, 8))).toEqual([{ from: 3, to: 5, bar: true }]);
    // Timed, not all day, midnight to midnight (codex sched-r1s P1): 24 h is a dot on its start day, 48 h one bar.
    expect(at(d(22), d(23), false)).toEqual([{ from: 1, to: 1, bar: false }]);
    expect(at(d(22), d(24), false)).toEqual([{ from: 1, to: 2, bar: true }]);
  });
  it('all day is the form toggle, kept on the recurrence, not read off the endpoints (codex sched-r1s P1)', () => {
    // Weekly on Tue, timed 00:00 to 00:00 two days after start: 48 h with the same endpoints an all-day window has.
    const timed = build4({ ...rec4(), weekdays: [1], wAllDay: false, wStart: '00:00', over24: true, daysAfter: 2, wEnd: '00:00' }).recurrence!;
    const allDay = build4({ ...rec4(), weekdays: [1], wAllDay: true, over24: true, daysAfter: 1 }).recurrence!;
    expect([timed.allDay, allDay.allDay]).toEqual([false, true]);
    const w = { start: d(22), end: d(24) };
    expect([isAllDay(timed, w), isAllDay(allDay, w)]).toEqual([false, true]);
    // An event saved before the toggle was kept has none: only then is midnight to midnight read as all day.
    const legacy: Recurrence = { kind: 'once', start: d(22), end: d(24) };
    expect([isAllDay(legacy, w), isAllDay(legacy, { start: d(22, 9), end: d(24) })]).toEqual([true, false]);
    for (const r of [build3({ ...rec3(), recurring: false, oAllDay: false }).recurrence!, build3({ ...rec3() }).recurrence!]) expect(r.allDay).toBe(false);
  });
  it('every builder path keeps the toggle that governs its window, with the other toggles set the other way (codex sched-r2s P2)', () => {
    for (const x of [true, false]) {
      const paths: [string, Recurrence | null][] = [
        ['Iteration 3, once', build3({ ...rec3(), recurring: false, oAllDay: x, wAllDay: !x }).recurrence],
        ['Iteration 3, recurring', build3({ ...rec3(), wAllDay: x, oAllDay: !x }).recurrence],
        ['Iteration 4, once', build4({ ...rec4(), recurring: false, pAllDay: x, fAllDay: !x, wAllDay: !x }).recurrence],
        ['Iteration 4, daily', build4({ ...rec4(), repeat: '1 day', pStartTime: '00:00', fAllDay: x, pAllDay: !x, wAllDay: !x }).recurrence],
        ['Iteration 4, weekly', build4({ ...rec4(), wAllDay: x, pAllDay: !x, fAllDay: !x }).recurrence],
      ];
      expect(paths.map(([name, r]) => [name, r?.allDay])).toEqual(paths.map(([name]) => [name, x]));
    }
  });
  it('the Unit dropdown reads day(s) and week(s) while its values stay day and week (Mike, dm-alisse 178080; codex sched-r1s P2)', () => {
    expect(Object.keys(UNIT_LABELS)).toEqual(['day', 'week']);
    expect(['day', 'week'].map((o) => optionText(o, UNIT_LABELS))).toEqual(['day(s)', 'week(s)']);
    expect(optionText('1 week')).toBe('1 week');
  });
  it('recurring windows that overlap still merge: daily 07:30 to 08:00 the next day is one continuous window', () => {
    const r: Recurrence = { kind: 'recurring', periodStart: d(21), periodEnd: d(24), every: 1, unit: 'day', weekdays: [], anchor: '2026-12-21', startTime: '07:30', lengthMs: 24.5 * 3_600_000 };
    expect(spans(r, d(21), d(28))).toEqual([span(d(21, 7, 30), d(24))]);
  });
  it('lanes: a bar and the labels it overlaps never share a lane, and a free lane is reused', () => {
    // Thu-Sat bar, a Thu label, a Mon label, a Sun label.
    expect(packLanes([{ from: 3, to: 5 }, { from: 3, to: 3 }, { from: 0, to: 0 }, { from: 6, to: 6 }])).toEqual([0, 1, 0, 0]);
    // Two bars that overlap on Wed: the second goes below.
    expect(packLanes([{ from: 0, to: 2 }, { from: 2, to: 4 }])).toEqual([0, 1]);
  });
});

describe('typed dates and times (where the browser has no picker)', () => {
  it('reads the design format, with or without the weekday, and ISO', () => {
    for (const t of ['Wed, 16 Dec 2026', 'Sun, 16 Dec 2026', '16 Dec 2026', '16 december 2026', ' 2026-12-16 ', '2026-12-16']) expect(parseDateStr(t)).toBe('2026-12-16');
    expect(parseDateStr('1 Mar 2027')).toBe('2027-03-01');
  });
  it('refuses what is not a date, and days the month does not have', () => {
    for (const t of ['', 'tomorrow', '16/12/2026', '31 Feb 2027', '2027-02-29', '16 Foo 2026', '2026-13-01', '2026-1-2', '2026-12-6', '16 Decade 2026', '16 Decemb 2026', '16 De 2026']) expect(parseDateStr(t)).toBeNull();
  });
  it('reads 24-hour times, ignoring "(Next day)", and refuses the rest', () => {
    expect(['07:45', '7:45', '23:59', '05:00 (Next day)', '00:00'].map(parseTimeStr)).toEqual(['07:45', '07:45', '23:59', '05:00', '00:00']);
    for (const t of ['24:00', '7:60', '745', '7.45', 'noon', '']) expect(parseTimeStr(t)).toBeNull();
  });
});
