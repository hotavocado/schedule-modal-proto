// Iteration 3 and Iteration 4 of the Availability tab, laid out and worded as the Figma frames are
// (M2-11276, file "Bugs and Fast Follows"). Each saves a ScheduleEvent through the shared Shell.
import { useMemo, useState } from 'react';
import { Box } from '@mui/material';
import { MAX_DAYS_AFTER, build3, build4, form3Default, form4Default, nextDay, parseRepeat, REPEATS, weeklyLengthMs, type Form3, type Form4, type Repeat } from './forms';
import { ACTIVITIES, SUBMISSION_LIMITS, Shell } from './Shell';
import { Card, DateField, DayChips, Helper, NumberField, Row, Segmented, SelectField, Sub, TimeField, Toggle } from './ui';
import { weeklySummary, type ScheduleEvent } from './model';

export interface ModalProps {
  /** The event being edited, or null to create one. */
  event: ScheduleEvent | null;
  onSave: (e: ScheduleEvent) => void;
  onRemove: (id: string | null) => void;
  onClose: () => void;
}

const newId = () => Math.random().toString(36).slice(2, 10);
const RECURRING = [{ value: 'yes', label: 'Recurring' }, { value: 'no', label: 'Not recurring' }] as const;

function useCommon(event: ScheduleEvent | null) {
  const [activity, setActivity] = useState(event?.activity ?? ACTIVITIES[0]);
  const [submissionLimit, setSubmissionLimit] = useState(event?.submissionLimit ?? SUBMISSION_LIMITS[0]);
  return { activity, setActivity, submissionLimit, setSubmissionLimit };
}

export function Modal3({ event, onSave, onRemove, onClose }: ModalProps) {
  const c = useCommon(event);
  const [f, setF] = useState<Form3>(() => (event?.iteration === 3 ? (event.form as Form3) : form3Default()));
  const set = <K extends keyof Form3>(k: K) => (v: Form3[K]) => setF((x) => ({ ...x, [k]: v }));
  const built = useMemo(() => build3(f), [f]);
  return (
    <Shell
      iteration={3}
      editing={!!event}
      activity={c.activity}
      submissionLimit={c.submissionLimit}
      onActivity={c.setActivity}
      onSubmissionLimit={c.setSubmissionLimit}
      errors={built.errors}
      onSave={() => built.recurrence && onSave({ id: event?.id ?? newId(), activity: c.activity, submissionLimit: c.submissionLimit, iteration: 3, recurrence: built.recurrence, form: f })}
      onRemove={() => onRemove(event?.id ?? null)}
      onClose={onClose}
    >
      <Card title="This event is:">
        <Segmented label="This event is" value={f.recurring ? 'yes' : 'no'} options={[...RECURRING]} onChange={(v) => set('recurring')(v === 'yes')} />
        {f.recurring && (
          <>
            <Sub>Repeat once every</Sub>
            <Row>
              <SelectField label="Every" value={String(f.every)} options={['1', '2', '3', '4']} onChange={(v) => set('every')(Number(v))} />
              <SelectField label="Unit" value={f.unit} options={['day', 'week']} labels={{ day: 'day(s)', week: 'week(s)' }} onChange={(v) => set('unit')(v as 'day' | 'week')} />
            </Row>
            {f.unit === 'week' && <DayChips label="Days of the week" value={f.weekdays} onChange={set('weekdays')} />}
          </>
        )}
      </Card>
      {f.recurring ? (
        <Card title="Availability period">
          <Toggle label="No end date" checked={f.pNoEnd} onChange={set('pNoEnd')} />
          {f.pNoEnd ? (
            <DateField label="Start date" value={f.pStart} onChange={set('pStart')} />
          ) : (
            <Row>
              <DateField label="Start date" value={f.pStart} onChange={set('pStart')} />
              <DateField label="End date" value={f.pEnd} onChange={set('pEnd')} error={f.pEnd < f.pStart} />
            </Row>
          )}
          <Sub>Available time window</Sub>
          <Toggle label="All day" checked={f.wAllDay} onChange={set('wAllDay')} />
          {!f.wAllDay && (
            <>
              <Row>
                <TimeField label="Start time" value={f.wStart} onChange={set('wStart')} />
                <TimeField label="End time" value={f.wEnd} onChange={set('wEnd')} suffix={nextDay(f.wStart, f.wEnd)} />
              </Row>
              <Helper>Recurring events cannot be longer than 24 hours. An earlier end time is on the next day.</Helper>
            </>
          )}
        </Card>
      ) : (
        <Card title="Availability">
          <Toggle label={f.oNoEnd ? 'All day (starts at beginning of first day)' : 'All day (start of first day to end of last day)'} checked={f.oAllDay} onChange={set('oAllDay')} />
          <Sub>Starts</Sub>
          {f.oAllDay ? <DateField label="Start date" value={f.oStartDate} onChange={set('oStartDate')} /> : (
            <Row>
              <DateField label="Start date" value={f.oStartDate} onChange={set('oStartDate')} />
              <TimeField label="Start time" value={f.oStartTime} onChange={set('oStartTime')} />
            </Row>
          )}
          <Sub>Ends</Sub>
          <Toggle label="No end date" checked={f.oNoEnd} onChange={set('oNoEnd')} />
          {!f.oNoEnd && (f.oAllDay ? <DateField label="End date" value={f.oEndDate} onChange={set('oEndDate')} /> : (
            <Row>
              <DateField label="End date" value={f.oEndDate} onChange={set('oEndDate')} />
              <TimeField label="End time" value={f.oEndTime} onChange={set('oEndTime')} />
            </Row>
          ))}
          <Helper>{onceHelper(f.oAllDay, f.oNoEnd)}</Helper>
        </Card>
      )}
    </Shell>
  );
}

export function Modal4({ event, onSave, onRemove, onClose }: ModalProps) {
  const c = useCommon(event);
  const [f, setF] = useState<Form4>(() => (event?.iteration === 4 ? (event.form as Form4) : form4Default()));
  const set = <K extends keyof Form4>(k: K) => (v: Form4[K]) => setF((x) => ({ ...x, [k]: v }));
  const built = useMemo(() => build4(f), [f]);
  const { unit } = parseRepeat(f.repeat);
  const period = (
    <Card title={f.recurring ? 'Availability period' : 'Availability'}>
      <Toggle label="All day (start of first day to end of last day)" checked={f.pAllDay} onChange={set('pAllDay')} />
      <Sub>Starts</Sub>
      {f.pAllDay ? <DateField label="Start date" value={f.pStartDate} onChange={set('pStartDate')} /> : (
        <Row>
          <DateField label="Start date" value={f.pStartDate} onChange={set('pStartDate')} />
          <TimeField label="Start time" value={f.pStartTime} onChange={set('pStartTime')} />
        </Row>
      )}
      <Sub>Ends</Sub>
      <Toggle label="No end date" checked={f.pNoEnd} onChange={set('pNoEnd')} />
      {!f.pNoEnd && (f.pAllDay ? <DateField label="End date" value={f.pEndDate} onChange={set('pEndDate')} /> : (
        <Row>
          <DateField label="End date" value={f.pEndDate} onChange={set('pEndDate')} />
          <TimeField label="End time" value={f.pEndTime} onChange={set('pEndTime')} />
        </Row>
      ))}
      <Helper>{f.recurring ? 'Recurring windows are limited to this period.' : onceHelper(f.pAllDay, f.pNoEnd, 4)}</Helper>
    </Card>
  );
  return (
    <Shell
      iteration={4}
      editing={!!event}
      activity={c.activity}
      submissionLimit={c.submissionLimit}
      onActivity={c.setActivity}
      onSubmissionLimit={c.setSubmissionLimit}
      errors={built.errors}
      onSave={() => built.recurrence && onSave({ id: event?.id ?? newId(), activity: c.activity, submissionLimit: c.submissionLimit, iteration: 4, recurrence: built.recurrence, form: f })}
      onRemove={() => onRemove(event?.id ?? null)}
      onClose={onClose}
    >
      <Card title="This event is:">
        <Segmented label="This event is" value={f.recurring ? 'yes' : 'no'} options={[...RECURRING]} onChange={(v) => set('recurring')(v === 'yes')} />
      </Card>
      {period}
      {f.recurring && unit === 'day' && (
        <Card title="Availability window">
          <Toggle label="All day (start of first day to end of last day)" checked={f.fAllDay} onChange={set('fAllDay')} />
          <Sub>First window starts</Sub>
          {f.fAllDay ? <DateField label="Start date" value={f.fStartDate} onChange={set('fStartDate')} /> : (
            <Row>
              <DateField label="Start date" value={f.fStartDate} onChange={set('fStartDate')} />
              <TimeField label="Start time" value={f.fStartTime} onChange={set('fStartTime')} />
            </Row>
          )}
          <Sub>First window ends</Sub>
          {f.fAllDay ? <DateField label="End date" value={f.fEndDate} onChange={set('fEndDate')} /> : (
            <Row>
              <DateField label="End date" value={f.fEndDate} onChange={set('fEndDate')} />
              <TimeField label="End time" value={f.fEndTime} onChange={set('fEndTime')} />
            </Row>
          )}
          <Helper>{f.fAllDay && f.fStartDate === f.fEndDate ? 'Available all day, every day.' : 'Overlapping windows stay continuously available.'}</Helper>
        </Card>
      )}
      {f.recurring && unit === 'week' && (
        <Card title="Availability window">
          <Toggle label={f.over24 ? 'All day (start of first day to end of last day)' : 'All day'} checked={f.wAllDay} onChange={set('wAllDay')} />
          {!f.wAllDay && (
            <>
              <Sub>Window starts</Sub>
              <TimeField label="Start time" value={f.wStart} onChange={set('wStart')} />
            </>
          )}
          <Sub>Window ends</Sub>
          <Toggle label="Greater than 24-hour window" checked={f.over24} onChange={set('over24')} />
          {f.over24 ? (
            f.wAllDay ? <NumberField label="Days after start" value={f.daysAfter} min={1} max={MAX_DAYS_AFTER} onChange={set('daysAfter')} /> : (
              <Row>
                <NumberField label="Days after start" value={f.daysAfter} min={1} max={MAX_DAYS_AFTER} onChange={set('daysAfter')} />
                <TimeField label="End time" value={f.wEnd} onChange={set('wEnd')} />
              </Row>
            )
          ) : (
            !f.wAllDay && <TimeField label="End time" value={f.wEnd} onChange={set('wEnd')} suffix={nextDay(f.wStart, f.wEnd)} />
          )}
          <Helper>{f.over24 ? 'Each selected day starts a window. Overlaps stay available.' : f.wAllDay ? 'Available all day on each selected day.' : 'An earlier end time is on the next day.'}</Helper>
        </Card>
      )}
      {f.recurring && (
        <Card title="Repeat the availability window">
          <SelectField label="Repeat every" value={f.repeat} options={[...REPEATS]} onChange={(v) => set('repeat')(v as Repeat)} />
          {unit === 'week' && (
            <>
              <Sub>Window starts on</Sub>
              <DayChips label="Window starts on" value={f.weekdays} onChange={set('weekdays')} />
              {f.weekdays.length > 0 && (!f.over24 || Number.isFinite(f.daysAfter)) && (
                <Box sx={{ fontSize: 16 }}>{weeklySummary(f.weekdays, f.wAllDay ? '00:00' : f.wStart, weeklyLengthMs(f))}</Box>
              )}
            </>
          )}
        </Card>
      )}
    </Shell>
  );
}

function onceHelper(allDay: boolean, noEnd: boolean, iteration: 3 | 4 = 3) {
  if (noEnd) return allDay ? (iteration === 4 ? 'Available continuously from the start, with no end date.' : 'Available continuously from the start of the first day.') : 'Available continuously from the start date and time';
  return allDay ? 'Available continuously from the first day through the last day' : 'Available continuously from start to end.';
}
