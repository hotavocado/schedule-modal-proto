// The preview calendar: one week, Monday to Sunday, hours down. Each saved schedule draws the windows it opens that
// week; a window that crosses midnight continues at the top of the next day's column, and one that runs past Sunday
// continues on the next week.
import { Box, ButtonBase, IconButton, Typography } from '@mui/material';
import ChevronLeft from '@mui/icons-material/ChevronLeft';
import ChevronRight from '@mui/icons-material/ChevronRight';
import { DAY_MS, WEEKDAYS, addDays, windowsIn, type ScheduleEvent } from './model';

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

export function Calendar({ week, onWeek, events, onOpen }: { week: Date; onWeek: (d: Date) => void; events: ScheduleEvent[]; onOpen: (e: ScheduleEvent) => void }) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(week, i));
  const end = addDays(week, 7);
  // Each event's windows this week, split at midnight into one piece per day.
  const pieces = events.flatMap((e, lane) =>
    windowsIn(e.recurrence, week, end).flatMap((w) => {
      const out: { e: ScheduleEvent; lane: number; day: number; top: number; height: number; label: string; whole: { start: Date; end: Date } }[] = [];
      for (let d = 0; d < 7; d++) {
        const ds = +days[d];
        const s = Math.max(+w.start, ds);
        const t = Math.min(+w.end, ds + DAY_MS);
        if (t <= s) continue;
        out.push({ e, lane, day: d, top: ((s - ds) / 3_600_000) * HOUR_PX, height: ((t - s) / 3_600_000) * HOUR_PX, label: windowLabel(w.start, w.end), whole: w });
      }
      return out;
    }),
  );
  const lanes = Math.max(1, events.length);
  const range = `${dayLabel(days[0])} – ${dayLabel(days[6])} ${days[6].getFullYear()}`;
  return (
    <Box component="section" aria-label="Preview calendar" sx={{ bgcolor: 'var(--color-surface)', borderRadius: '16px', border: '1px solid var(--color-outline-variant)', overflow: 'hidden' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 2, py: 1.5, borderBottom: '1px solid var(--color-outline-variant)' }}>
        <IconButton aria-label="Previous week" onClick={() => onWeek(addDays(week, -7))}><ChevronLeft /></IconButton>
        <IconButton aria-label="Next week" onClick={() => onWeek(addDays(week, 7))}><ChevronRight /></IconButton>
        <Typography component="h2" sx={{ fontSize: 20, flex: 1 }} aria-live="polite">{range}</Typography>
      </Box>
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
    </Box>
  );
}
