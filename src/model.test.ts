// The window rules, on the frames' own example values (Wed 16 Dec 2026 to Sun 27 Dec 2026, Mon and Thu).
import { describe, expect, it } from 'vitest';
import { build3, build4, form3Default, form4Default } from './forms';
import { weeklySummary, windowsIn, type Recurrence } from './model';

const d = (day: number, h = 0, m = 0) => new Date(2026, 11, day, h, m);
const spans = (r: Recurrence | null, from = d(14), to = d(28)) => windowsIn(r!, from, to).map((s) => [s.start.toString(), s.end.toString()]);
const span = (a: Date, b: Date) => [a.toString(), b.toString()];

describe('Iteration 3', () => {
  it('weekly Mon and Thu 07:30-22:00 within 16-27 Dec opens Thu 17, Mon 21 and Thu 24', () => {
    expect(spans(build3(form3Default()).recurrence)).toEqual([span(d(17, 7, 30), d(17, 22)), span(d(21, 7, 30), d(21, 22)), span(d(24, 7, 30), d(24, 22))]);
  });
  it('an earlier end time is on the next day, so the window is under 24 hours (07:30 to 05:00 is 21.5 h)', () => {
    const r = build3({ ...form3Default(), wEnd: '05:00' }).recurrence!;
    expect(r.kind === 'recurring' && r.lengthMs).toBe(21.5 * 3_600_000);
    expect(spans(r)[0]).toEqual(span(d(17, 7, 30), d(18, 5)));
  });
  it('the period runs through the end of its end date', () => {
    const r = build3({ ...form3Default(), unit: 'day', wAllDay: true }).recurrence!;
    expect(spans(r)).toEqual([span(d(16), d(28))]);
  });
  it('not recurring is one continuous window', () => {
    expect(spans(build3({ ...form3Default(), recurring: false }).recurrence)).toEqual([span(d(16, 7, 30), d(27, 8))]);
  });
  it('refuses an end before the start, and a week with no days', () => {
    expect(build3({ ...form3Default(), recurring: false, oEndDate: '2026-12-15' }).errors).toEqual(['Ends must be after Starts.']);
    expect(build3({ ...form3Default(), weekdays: [] }).errors).toEqual(['Choose at least one day of the week.']);
  });
});

describe('Iteration 4', () => {
  it('weekly, over 24 h, 2 days after start at 08:00: Thu 17 07:30-Sat 19 08:00, Mon 21-Wed 23, Thu 24-Sat 26', () => {
    expect(spans(build4(form4Default()).recurrence)).toEqual([span(d(17, 7, 30), d(19, 8)), span(d(21, 7, 30), d(23, 8)), span(d(24, 7, 30), d(26, 8))]);
    expect(weeklySummary([0, 3], '07:30', 48.5 * 3_600_000)).toBe('Mon 07:30–Wed 08:00; Thu 07:30–Sat 08:00');
  });
  it('a window the period cuts off ends with the period (Sun 27 08:00)', () => {
    const r = build4({ ...form4Default(), weekdays: [5] }).recurrence!;
    expect(spans(r)).toEqual([span(d(19, 7, 30), d(21, 8)), span(d(26, 7, 30), d(27, 8))]);
  });
  it('daily with a first window of Wed 16 07:30 to Fri 18 08:00: the windows overlap and stay one continuous span', () => {
    const r = build4({ ...form4Default(), repeat: '1 day' }).recurrence!;
    expect(spans(r)).toEqual([span(d(16, 7, 30), d(27, 8))]);
  });
  it('every 3 days with a 1-day first window leaves gaps', () => {
    const r = build4({ ...form4Default(), repeat: '3 days', fEndDate: '2026-12-17' }).recurrence!;
    expect(spans(r)).toEqual([span(d(16, 7, 30), d(17, 8)), span(d(19, 7, 30), d(20, 8)), span(d(22, 7, 30), d(23, 8)), span(d(25, 7, 30), d(26, 8))]);
  });
  it('over 24 h must really be over 24 h', () => {
    expect(build4({ ...form4Default(), daysAfter: 1, wEnd: '07:00' }).errors[0]).toMatch(/more than 24 hours/);
    expect(build4({ ...form4Default(), daysAfter: 1, wEnd: '08:00' }).errors).toEqual([]);
  });
  it('the first daily window must start inside the period', () => {
    expect(build4({ ...form4Default(), repeat: '1 day', fStartDate: '2026-12-15', fEndDate: '2026-12-15', fEndTime: '09:00' }).errors).toEqual(['The first window must start inside the availability period.']);
  });
  it('the same weekly window under Iteration 3 cannot pass 24 hours: its longest is 07:30 to 07:30 next day', () => {
    const r = build3({ ...form3Default(), wEnd: '07:30' }).recurrence!;
    expect(r.kind === 'recurring' && r.lengthMs).toBe(24 * 3_600_000);
  });
});
