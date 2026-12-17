// Pick Iteration 3 or Iteration 4 of the schedule modal, make a schedule with it, and see the windows it opens on a
// preview week. Schedules stay in this browser only (localStorage).
import { useEffect, useState } from 'react';
import { Box, Button, IconButton, Link, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import Add from '@mui/icons-material/Add';
import Edit from '@mui/icons-material/EditOutlined';
import Delete from '@mui/icons-material/DeleteOutlined';
import { Calendar, colorOf } from './Calendar';
import { Modal3, Modal4 } from './Modals';
import { atTime, describe, type ScheduleEvent } from './model';
import { START } from './forms';

const KEY = 'schedule-modal-proto/events';
const FIGMA = 'https://www.figma.com/design/NVP7wLyiN0U80HZI7w6UU0/Bugs-and-Fast-Follows?node-id=4540-62';
/** The calendar opens on the frames' example start date (Wed 16 Dec 2026): its week, or its month. */
const FIRST_DAY = atTime(START);

function load(): ScheduleEvent[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]') as ScheduleEvent[];
    return raw.map((e) => {
      const r = e.recurrence;
      const recurrence =
        r.kind === 'once'
          ? { ...r, start: new Date(r.start), end: r.end ? new Date(r.end) : null }
          : { ...r, periodStart: new Date(r.periodStart), periodEnd: r.periodEnd ? new Date(r.periodEnd) : null };
      return { ...e, recurrence };
    });
  } catch {
    return [];
  }
}

export default function App() {
  const [iteration, setIteration] = useState<3 | 4>(4);
  const [events, setEvents] = useState<ScheduleEvent[]>(load);
  const [day, setDay] = useState(FIRST_DAY);
  /** The modal open now: a new schedule in the chosen iteration, or an existing one in the iteration that made it. */
  const [open, setOpen] = useState<{ iteration: 3 | 4; event: ScheduleEvent | null } | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(events));
    } catch {
      // Private windows may refuse storage; the page still works for this visit.
    }
  }, [events]);

  const save = (e: ScheduleEvent) => {
    setEvents((xs) => (xs.some((x) => x.id === e.id) ? xs.map((x) => (x.id === e.id ? e : x)) : [...xs, e]));
    setOpen(null);
  };
  const remove = (id: string | null) => {
    if (id) setEvents((xs) => xs.filter((x) => x.id !== id));
    setOpen(null);
  };
  const Modal = open?.iteration === 3 ? Modal3 : Modal4;

  return (
    <Box sx={{ maxWidth: 1200, mx: 'auto', px: 2, py: 3, display: 'grid', gap: 3 }}>
      <Box component="header" sx={{ display: 'grid', gap: 1 }}>
        <Typography component="h1" sx={{ fontSize: 28 }}>Activity schedule: Iteration 3 vs Iteration 4</Typography>
        <Typography sx={{ color: 'var(--color-on-surface-variant)', maxWidth: 820 }}>
          A prototype of the Curious Admin "Create Activity Schedule" modal from M2-11276 (Future assessments over 24 hours).
          Iteration 3 caps a recurring window at 24 hours: it is a start time and an end time, and an earlier end is the next day.
          Iteration 4 lets a recurring window run for days. Choose one, create a schedule, and Save puts its windows on the calendar below, by week or by month.{' '}
          <Link href={FIGMA} target="_blank" rel="noopener">Figma frames</Link>.
        </Typography>
      </Box>

      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center' }}>
        <ToggleButtonGroup
          exclusive
          aria-label="Modal iteration"
          value={iteration}
          onChange={(_, v) => v && setIteration(v)}
          sx={{ '& .MuiToggleButton-root': { textTransform: 'none', px: 3, fontSize: 15, '&.Mui-selected': { bgcolor: 'var(--color-secondary-container)', color: 'var(--color-on-secondary-container)' } } }}
        >
          <ToggleButton value={3}>Iteration 3</ToggleButton>
          <ToggleButton value={4}>Iteration 4</ToggleButton>
        </ToggleButtonGroup>
        <Button variant="contained" startIcon={<Add />} onClick={() => setOpen({ iteration, event: null })}>
          Create schedule
        </Button>
        {events.length > 0 && (
          <Button variant="textbutton" onClick={() => setEvents([])}>Clear all</Button>
        )}
      </Box>

      {events.length > 0 && (
        <Box component="ul" aria-label="Schedules" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 1 }}>
          {events.map((e, i) => (
            <Box component="li" key={e.id} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, bgcolor: 'var(--color-surface)', border: '1px solid var(--color-outline-variant)', borderRadius: '12px', px: 2, py: 1 }}>
              <Box sx={{ width: 12, height: 12, borderRadius: '50%', bgcolor: colorOf(i).edge, flex: 'none' }} />
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography sx={{ fontSize: 15 }}><strong>{e.activity}</strong> · Iteration {e.iteration} · {e.submissionLimit}</Typography>
                <Typography sx={{ fontSize: 14, color: 'var(--color-on-surface-variant)' }}>{describe(e.recurrence)}</Typography>
              </Box>
              <IconButton aria-label={`Edit ${e.activity} schedule`} onClick={() => setOpen({ iteration: e.iteration, event: e })}><Edit /></IconButton>
              <IconButton aria-label={`Delete ${e.activity} schedule`} onClick={() => remove(e.id)}><Delete /></IconButton>
            </Box>
          ))}
        </Box>
      )}

      <Calendar day={day} onDay={setDay} events={events} onOpen={(e) => setOpen({ iteration: e.iteration, event: e })} />

      {open && <Modal key={open.event?.id ?? `new-${open.iteration}`} event={open.event} onSave={save} onRemove={remove} onClose={() => setOpen(null)} />}
    </Box>
  );
}
