// The preview calendar, by week or by month. Week: Monday to Sunday, hours down; a window that crosses midnight
// continues at the top of the next day's column, and one that runs past Sunday continues on the next week. Month: the
// month's Mon-Sun weeks; a window that spans days is a bar across them, a window inside one day is a short label.
import { useState } from 'react';
import { Box, ButtonBase, IconButton, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import ChevronLeft from '@mui/icons-material/ChevronLeft';
import ChevronRight from '@mui/icons-material/ChevronRight';
import { WEEKDAYS, addDays, monthPieces, monthWeeks, packLanes, splitByDay, startOfWeek, wholeWindowsIn, windowsIn, type ScheduleEvent } from './model';

const HOUR_PX = 28;
const COLORS = [
  { bg: 'var(--color-secondary-container)', fg: 'var(--color-on-secondary-container)', edge: 'var(--color-secondary)' },
  { bg: 'var(--color-tertiary-container)', fg: 'var(--color-on-tertiary-container)', edge: 'var(--color-tertiary)' },
  { bg: '#d9f2dc', fg: '#0b3d14', edge: '#2e7d32' },
  { bg: '#ffe8c2', fg: '#3d2600', edge: '#b26a00' },
];
export const colorOf = (i: number) => COLORS[i % COLORS.length];

const hm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
/** "07:30–22:00" inside one day; "Thu 07:30 → Sat 08:00" when the window crosses midnight. */
const windowLabel = (s: Date, e: Date) => {
  const sameDay = s.toDateString() === new Date(+e - 1).toDateString();
  return sameDay ? `${hm(s)}–${e.getHours() + e.getMinutes() === 0 ? '24:00' : hm(e)}` : `${WEEKDAYS[(s.getDay() + 6) % 7]} ${hm(s)} → ${WEEKDAYS[(e.getDay() + 6) % 7]} ${hm(e)}`;
};
const dayLabel = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

type View = 'week' | 'month';
interface Props {
  events: ScheduleEvent[];
  onOpen: (e: ScheduleEvent) => void;
}

/** `day` is the date in focus: week view shows its week, month view its month. */
export function Calendar({ day, onDay, events, onOpen }: Props & { day: Date; onDay: (d: Date) => void }) {
  const [view, setView] = useState<View>('week');
  const week = startOfWeek(day);
  // A month step keeps the day of the month (clamped to the month's length), so Week then shows the same part of it.
  const step = (n: number) =>
    onDay(view === 'week' ? addDays(day, 7 * n) : new Date(day.getFullYear(), day.getMonth() + n, Math.min(day.getDate(), new Date(day.getFullYear(), day.getMonth() + n + 1, 0).getDate())));
  const range =
    view === 'week'
      ? `${dayLabel(week)}${week.getFullYear() !== addDays(week, 6).getFullYear() ? ` ${week.getFullYear()}` : ''} – ${dayLabel(addDays(week, 6))} ${addDays(week, 6).getFullYear()}`
      : day.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  return (
    <Box component="section" aria-label="Preview calendar" sx={{ bgcolor: 'var(--color-surface)', borderRadius: '16px', border: '1px solid var(--color-outline-variant)', overflow: 'hidden' }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, px: 2, py: 1.5, borderBottom: '1px solid var(--color-outline-variant)' }}>
        <IconButton aria-label={`Previous ${view}`} onClick={() => step(-1)}><ChevronLeft /></IconButton>
        <IconButton aria-label={`Next ${view}`} onClick={() => step(1)}><ChevronRight /></IconButton>
        <Typography component="h2" sx={{ fontSize: 20, flex: 1 }} aria-live="polite">{range}</Typography>
        <ToggleButtonGroup
          exclusive
          size="small"
          aria-label="Calendar view"
          value={view}
          onChange={(_, v: View | null) => v && setView(v)}
          sx={{ '& .MuiToggleButton-root': { textTransform: 'none', px: 2, fontSize: 14, '&.Mui-selected': { bgcolor: 'var(--color-secondary-container)', color: 'var(--color-on-secondary-container)' } } }}
        >
          <ToggleButton value="week">Week</ToggleButton>
          <ToggleButton value="month">Month</ToggleButton>
        </ToggleButtonGroup>
      </Box>
      {view === 'week' ? <WeekGrid week={week} events={events} onOpen={onOpen} /> : <MonthGrid month={day} events={events} onOpen={onOpen} />}
    </Box>
  );
}

function WeekGrid({ week, events, onOpen }: Props & { week: Date }) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(week, i));
  const end = addDays(week, 7);
  // Each event's windows this week, split at midnight into one piece per day.
  const pieces = events.flatMap((e, lane) =>
    windowsIn(e.recurrence, week, end).flatMap((w) =>
      splitByDay(w, days).map(({ day, from, to }) => ({ e, lane, day, top: from * HOUR_PX, height: (to - from) * HOUR_PX, label: windowLabel(w.start, w.end), whole: w })),
    ),
  );
  const lanes = Math.max(1, events.length);
  return (
    <Box sx={{ overflowX: 'auto' }}>
      <Box sx={{ minWidth: 720 }}>
        <Box sx={{ display: 'grid', gridTemplateColumns: '48px repeat(7, 1fr)', borderBottom: '1px solid var(--color-outline-variant)' }}>
          <span />
          {days.map((d, i) => (
            <Box key={i} sx={{ textAlign: 'center', py: 1 }}>
              <Typography sx={{ fontSize: 12, color: 'var(--color-on-surface-variant)' }}>{WEEKDAYS[i]}</Typography>
              <Typography sx={{ fontSize: 20 }}>{d.getDate()}</Typography>
            </Box>
          ))}
        </Box>
        <Box sx={{ display: 'grid', gridTemplateColumns: '48px repeat(7, 1fr)', position: 'relative', height: HOUR_PX * 24 }}>
          <Box sx={{ position: 'relative' }}>
            {Array.from({ length: 24 }, (_, h) => (
              <Typography key={h} sx={{ position: 'absolute', top: h * HOUR_PX - 7, right: 6, fontSize: 11, color: 'var(--color-on-surface-variant)' }}>{h ? `${String(h).padStart(2, '0')}:00` : ''}</Typography>
            ))}
          </Box>
          {days.map((_, d) => (
            <Box key={d} sx={{ position: 'relative', borderLeft: '1px solid var(--color-outline-variant)', backgroundImage: `repeating-linear-gradient(to bottom, transparent 0 ${HOUR_PX - 1}px, var(--color-surface-3) ${HOUR_PX - 1}px ${HOUR_PX}px)` }}>
              {pieces.filter((p) => p.day === d).map((p, i) => {
                const c = colorOf(p.lane);
                return (
                  <ButtonBase
                    key={`${p.e.id}-${i}`}
                    onClick={() => onOpen(p.e)}
                    aria-label={`${p.e.activity}, Iteration ${p.e.iteration}: open ${p.label}. Edit`}
                    title={`${p.e.activity} (Iteration ${p.e.iteration}): ${p.whole.start.toLocaleString('en-GB')} → ${p.whole.end.toLocaleString('en-GB')}`}
                    sx={{
                      position: 'absolute', top: p.top, height: Math.max(p.height, 6), left: `calc(${(p.lane / lanes) * 100}% + 2px)`, width: `calc(${100 / lanes}% - 4px)`,
                      bgcolor: c.bg, color: c.fg, borderLeft: `3px solid ${c.edge}`, borderRadius: '6px', alignItems: 'flex-start', justifyContent: 'flex-start',
                      px: 0.5, py: 0.25, overflow: 'hidden', textAlign: 'left', fontSize: 11, lineHeight: 1.25, display: 'flex', flexDirection: 'column',
                    }}
                  >
                    {p.height >= 22 && <strong style={{ display: 'block' }}>{p.e.activity}</strong>}
                    {p.height >= 36 && <span>{p.label}</span>}
                  </ButtonBase>
                );
              })}
            </Box>
          ))}
        </Box>
      </Box>
    </Box>
  );
}

const dhm = (d: Date) => `${d.getDate()} ${d.toLocaleDateString('en-GB', { month: 'short' })} ${hm(d)}`;

/** One month row's items: every event's windows that touch this Mon-Sun week, in lanes. */
function monthRow(week: Date, events: ScheduleEvent[]) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(week, i));
  const weekEnd = addDays(week, 7);
  const items = events.flatMap((e, color) =>
    wholeWindowsIn(e.recurrence, week, weekEnd).flatMap(({ span: whole, noEnd }) => {
      // monthPieces: all day is a bar in each day, a timed window over 24 h one bar across its days, any other a dot on
      // its start day.
      const crosses = whole.start.toDateString() !== new Date(+whole.end - 1).toDateString();
      const allDay = whole.start.getHours() + whole.start.getMinutes() + whole.end.getHours() + whole.end.getMinutes() === 0;
      const label = allDay ? 'all day' : crosses ? `${dhm(whole.start)} → ${noEnd ? 'no end' : dhm(whole.end)}` : windowLabel(whole.start, whole.end);
      return monthPieces(whole, days).map(({ from, to, bar }) => ({
        e, color, from, to, multi: bar, label, whole,
        // A bar across days that began in an earlier week, or runs on into the next, is open on that side.
        fromEarlier: bar && !allDay && +whole.start < +week, toLater: bar && !allDay && +whole.end > +weekEnd,
      }));
    }),
  );
  const lanes = packLanes(items);
  return items.map((it, i) => ({ ...it, lane: lanes[i] }));
}

const MONTH_LANE_PX = 22;

function MonthGrid({ month, events, onOpen }: Props & { month: Date }) {
  const weeks = monthWeeks(month);
  return (
    <Box sx={{ overflowX: 'auto' }}>
      <Box sx={{ minWidth: 720 }}>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', borderBottom: '1px solid var(--color-outline-variant)' }}>
          {WEEKDAYS.map((d) => <Typography key={d} sx={{ textAlign: 'center', py: 1, fontSize: 12, color: 'var(--color-on-surface-variant)' }}>{d}</Typography>)}
        </Box>
        {weeks.map((week) => {
          const items = monthRow(week, events);
          const lanes = items.reduce((n, it) => Math.max(n, it.lane + 1), 0);
          return (
            <Box key={+week} sx={{ position: 'relative', minHeight: 112, pb: 1, borderBottom: '1px solid var(--color-outline-variant)' }}>
              <Box aria-hidden sx={{ position: 'absolute', inset: 0, display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)' }}>
                {Array.from({ length: 7 }, (_, i) => <Box key={i} sx={{ borderLeft: i ? '1px solid var(--color-outline-variant)' : 0 }} />)}
              </Box>
              <Box sx={{ position: 'relative', display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gridTemplateRows: `28px repeat(${lanes}, ${MONTH_LANE_PX}px)`, rowGap: '2px' }}>
                {Array.from({ length: 7 }, (_, i) => {
                  const d = addDays(week, i);
                  const inMonth = d.getMonth() === month.getMonth();
                  return (
                    <Typography key={i} sx={{ gridColumn: i + 1, gridRow: 1, px: 1, pt: 0.5, fontSize: 14, color: inMonth ? 'var(--color-on-surface)' : 'var(--color-outline)' }}>
                      {d.getDate() === 1 ? `${d.getDate()} ${d.toLocaleDateString('en-GB', { month: 'short' })}` : d.getDate()}
                    </Typography>
                  );
                })}
                {items.map((it, i) => {
                  const c = colorOf(it.color);
                  // A bar that began in an earlier week, or runs on into the next, is open on that side.
                  const left = it.fromEarlier ? 0 : 6;
                  const right = it.toLater ? 0 : 6;
                  return (
                    <ButtonBase
                      key={`${it.e.id}-${i}`}
                      onClick={() => onOpen(it.e)}
                      aria-label={`${it.e.activity}, Iteration ${it.e.iteration}: open ${it.label}. Edit`}
                      title={`${it.e.activity} (Iteration ${it.e.iteration}): ${it.label}`}
                      sx={{
                        gridColumn: `${it.from + 1} / ${it.to + 2}`, gridRow: it.lane + 2, ml: it.fromEarlier ? 0 : '3px', mr: it.toLater ? 0 : '3px', px: 0.75, minWidth: 0,
                        display: 'block', textAlign: 'left', fontSize: 12, lineHeight: `${MONTH_LANE_PX}px`, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                        ...(it.multi
                          ? { bgcolor: c.bg, color: c.fg, borderRadius: `${left}px ${right}px ${right}px ${left}px`, borderLeft: it.fromEarlier ? 0 : `3px solid ${c.edge}` }
                          : { color: 'var(--color-on-surface)', borderRadius: '6px', '&:hover': { bgcolor: 'var(--color-surface-3)' } }),
                      }}
                    >
                      {!it.multi && <Box component="span" sx={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', bgcolor: c.edge, mr: 0.75, verticalAlign: 'middle' }} />}
                      {it.multi ? <><strong>{it.e.activity}</strong> {it.label}</> : <>{hm(it.whole.start)} <strong>{it.e.activity}</strong></>}
                    </ButtonBase>
                  );
                })}
              </Box>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}
