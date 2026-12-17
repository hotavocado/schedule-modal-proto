// The controls the Figma frames are made of, as MUI components under the builder's theme (src/theme): a two-way
// segmented control, a switch, outlined fields (select, date, time, number) and day chips, on a light card.
import { useRef, useState, type ReactNode } from 'react';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import { Box, Button, FormControlLabel, IconButton, InputAdornment, MenuItem, Popover, Select, Switch, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import ChevronLeft from '@mui/icons-material/ChevronLeft';
import ChevronRight from '@mui/icons-material/ChevronRight';
import Check from '@mui/icons-material/Check';
import CalendarToday from '@mui/icons-material/CalendarTodayOutlined';
import Schedule from '@mui/icons-material/ScheduleOutlined';
import { optionText } from './forms';
import { WEEKDAYS, atTime, dateStr, fmtDate, fmtDateStr, parseDateStr, parseTimeStr, type DateStr, type TimeStr } from './model';

export function Card({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <Box component="section" sx={{ bgcolor: 'var(--color-surface)', borderRadius: '16px', p: 2, display: 'grid', gap: 2 }}>
      {title && <Typography component="h3" sx={{ fontSize: 18 }}>{title}</Typography>}
      {children}
    </Box>
  );
}

export const Sub = ({ children }: { children: ReactNode }) => <Typography component="h4" sx={{ fontSize: 18, mt: 0.5 }}>{children}</Typography>;
export const Lead = ({ children }: { children: ReactNode }) => <Typography sx={{ fontSize: 18 }}>{children}</Typography>;
export const Row = ({ children }: { children: ReactNode }) => <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 3 }}>{children}</Box>;
export const Helper = ({ children, error }: { children: ReactNode; error?: boolean }) => (
  <Typography role={error ? 'alert' : undefined} sx={{ fontSize: 16, color: error ? 'var(--color-error)' : 'var(--color-on-surface)' }}>{children}</Typography>
);

const pillGroup = {
  width: '100%',
  borderRadius: '100px',
  bgcolor: 'var(--color-surface)',
  '& .MuiToggleButton-root': {
    flex: 1, textTransform: 'none', fontSize: 14, color: 'var(--color-on-surface)', border: '1px solid var(--color-outline)', gap: 1, py: 1,
    '&:first-of-type': { borderTopLeftRadius: '100px', borderBottomLeftRadius: '100px' },
    '&:last-of-type': { borderTopRightRadius: '100px', borderBottomRightRadius: '100px' },
    '&.Mui-selected, &.Mui-selected:hover': { bgcolor: 'var(--color-secondary-container)', color: 'var(--color-on-secondary-container)' },
  },
};

export function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <ToggleButtonGroup exclusive aria-label={label} value={value} onChange={(_, v) => v !== null && onChange(v)} sx={pillGroup}>
      {options.map((o) => (
        <ToggleButton key={o.value} value={o.value} aria-label={o.label}>
          {value === o.value && <Check sx={{ fontSize: 18 }} />}
          {o.label}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}

export function DayChips({ label, value, onChange }: { label: string; value: number[]; onChange: (v: number[]) => void }) {
  return (
    <ToggleButtonGroup aria-label={label} value={value} onChange={(_, v: number[]) => onChange([...v].sort())} sx={{ ...pillGroup, '& .MuiToggleButton-root': { ...pillGroup['& .MuiToggleButton-root'], px: 0.5, minWidth: 0 } }}>
      {WEEKDAYS.map((d, i) => (
        <ToggleButton key={d} value={i} aria-label={d}>
          {value.includes(i) && <Check sx={{ fontSize: 18 }} />}
          {d}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}

/** The frames' switch: a black track with a white thumb when on, an outlined grey one when off. */
export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <FormControlLabel
      label={label}
      sx={{ ml: 0, gap: 1, '& .MuiFormControlLabel-label': { fontSize: 16 } }}
      control={
        <Switch
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          disableRipple
          sx={{
            width: 52, height: 32, p: 0,
            '& .MuiSwitch-switchBase': { p: '8px', '&.Mui-checked': { transform: 'translateX(20px)', p: '4px', color: 'var(--color-on-primary)', '& + .MuiSwitch-track': { bgcolor: 'var(--color-primary)', opacity: 1, border: 0 } } },
            '& .MuiSwitch-thumb': { width: 16, height: 16, boxShadow: 'none', bgcolor: 'var(--color-outline)' },
            '& .Mui-checked .MuiSwitch-thumb': { width: 24, height: 24, bgcolor: 'var(--color-on-primary)' },
            '& .MuiSwitch-track': { borderRadius: 16, bgcolor: 'var(--color-surface-variant)', border: '2px solid var(--color-outline)', opacity: 1, boxSizing: 'border-box' },
          }}
        />
      }
    />
  );
}

const fieldSx = { bgcolor: 'transparent', '& .MuiOutlinedInput-root': { borderRadius: '4px' } };

/** `labels` names an option where its text differs from its value (Unit: "day(s)" for 'day'). */
export function SelectField({ label, value, options, labels, onChange }: { label: string; value: string; options: string[]; labels?: Record<string, string>; onChange: (v: string) => void }) {
  return (
    <TextField select fullWidth label={label} value={value} onChange={(e) => onChange(e.target.value)} sx={fieldSx}>
      {options.map((o) => <MenuItem key={o} value={o}>{optionText(o, labels)}</MenuItem>)}
    </TextField>
  );
}

/**
 * A date or time, always shown the way the frames show it ("Wed, 16 Dec 2026", "05:00 (Next day)"). A click on the field
 * or its icon opens Curious Admin's picker (mindlogger-admin src/shared/components DatePicker and TimePicker: react-datepicker
 * with the admin's styling, re-expressed here in our tokens): a calendar with Cancel and OK for a date, a list every 15
 * minutes for a time. The field also takes typing ("20 Dec 2026", "2026-12-20", "07:45"), read on Enter or when it loses
 * focus; anything it cannot read leaves the value as it was.
 */
function PickerField({ kind, label, shown, value, onChange, error }: { kind: 'date' | 'time'; label: string; shown: string; value: string; onChange: (v: string) => void; error?: boolean }) {
  const field = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  /** The open picker: where it hangs, and the value it starts from. */
  const [picker, setPicker] = useState<{ anchor: HTMLElement; from: string } | null>(null);
  /** What the user has typed and not yet committed; null until they type, so the field shows the design's text till then. */
  const [draft, setDraft] = useState<string | null>(null);
  /** Commits what was typed, if it reads, and returns the value the field now holds. */
  const commit = () => {
    let v = value;
    if (draft !== null) {
      const typed = kind === 'date' ? parseDateStr(draft) : parseTimeStr(draft);
      if (typed) {
        onChange(typed);
        v = typed;
      }
      setDraft(null);
    }
    return v;
  };
  // What was typed goes in first, so the picker starts from it and OK cannot write the old value back over it.
  const open = () => {
    if (field.current) setPicker({ anchor: field.current, from: commit() });
  };
  // Every close puts focus back in the field, however the picker was opened.
  const close = () => {
    setPicker(null);
    requestAnimationFrame(() => input.current?.focus());
  };
  return (
    <>
      <TextField
        fullWidth
        ref={field}
        inputRef={input}
        label={label}
        value={draft ?? shown}
        error={error}
        onClick={open}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            commit();
          }
          if (e.key === 'ArrowDown' && e.altKey) {
            e.preventDefault();
            open();
          }
          // Escape drops what was typed and stays in the modal; with nothing typed it closes the modal as usual.
          if (e.key === 'Escape' && draft !== null) {
            e.stopPropagation();
            setDraft(null);
          }
        }}
        sx={fieldSx}
        slotProps={{
          htmlInput: {
            'aria-haspopup': 'dialog',
            'aria-description': `${kind === 'date' ? 'Type a date, for example 20 Dec 2026' : 'Type a time, for example 07:45'}, or press Alt+Down to choose one`,
          },
          input: {
            endAdornment: (
              <InputAdornment position="end">
                {/* Its own click only: the field's onClick would open the picker a second time. */}
                <IconButton
                  edge="end"
                  aria-label={`Choose ${label.toLowerCase()}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    open();
                  }}
                  size="small"
                >
                  {kind === 'date' ? <CalendarToday /> : <Schedule />}
                </IconButton>
              </InputAdornment>
            ),
          },
        }}
      />
      {picker && kind === 'date' && <DatePopover anchor={picker.anchor} value={picker.from} onCommit={onChange} onClose={close} />}
      {picker && kind === 'time' && <TimePopover anchor={picker.anchor} value={picker.from} onCommit={onChange} onClose={close} />}
    </>
  );
}

/** The admin's popover paper: surface-2, its light2 shadow. */
const popoverPaper = { bgcolor: 'var(--color-surface-2)', boxShadow: '0px 3px 6px 0px rgba(0, 0, 0, 0.16), 0px 3px 6px 0px rgba(0, 0, 0, 0.23)', backgroundImage: 'none' };
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/**
 * The admin's date picker: "Select date" over the date chosen so far, a month with single-letter weekday names, and
 * Cancel / OK. A day click only moves the choice; OK, or a click outside, keeps it; Cancel or Escape drops it.
 */
function DatePopover({ anchor, value, onCommit, onClose }: { anchor: HTMLElement; value: DateStr; onCommit: (v: DateStr) => void; onClose: () => void }) {
  const [pending, setPending] = useState(() => atTime(value));
  const keep = () => {
    onCommit(dateStr(pending));
    onClose();
  };
  const thisYear = new Date().getFullYear();
  const years = Array.from({ length: thisYear + 10 - 2019 + 1 }, (_, i) => 2019 + i);
  return (
    <Popover
      open
      anchorEl={anchor}
      disableRestoreFocus
      onClose={(_, reason) => {
        if (reason === 'escapeKeyDown') onClose();
        else keep();
      }}
      anchorOrigin={{ vertical: 'center', horizontal: 'center' }}
      transformOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      slotProps={{ paper: { role: 'dialog', 'aria-label': 'Select date', sx: { ...popoverPaper, borderRadius: '30px', ...calendarSx } } as object }}
    >
      <Box sx={{ borderBottom: '1px solid var(--color-outline-variant)', px: 3, pt: 2, pb: 1.5 }}>
        <Typography sx={{ fontSize: 14, lineHeight: '20px', letterSpacing: '0.1px', color: 'var(--color-on-surface-variant)' }}>Select date</Typography>
        <Typography sx={{ fontSize: 24, lineHeight: '32px' }}>{fmtDate(pending)}</Typography>
      </Box>
      <DatePicker
        inline
        selected={pending}
        onChange={(d: Date | null) => d && setPending(d)}
        formatWeekDay={(name: string) => name[0]}
        renderCustomHeader={({ monthDate, decreaseMonth, increaseMonth, changeYear }) => (
          <Box sx={{ display: 'flex', alignItems: 'center', px: 1.5, py: 1, color: 'var(--color-on-surface-variant)' }}>
            <Box sx={{ mr: 0.5, fontSize: 16 }}>{MONTH_NAMES[monthDate.getMonth()]}</Box>
            <Select
              variant="standard"
              disableUnderline
              value={monthDate.getFullYear()}
              onChange={(e) => changeYear(Number(e.target.value))}
              inputProps={{ 'aria-label': 'Year' }}
              sx={{ fontSize: 16, color: 'inherit', '& .MuiSelect-select': { py: 0 } }}
            >
              {years.map((y) => <MenuItem key={y} value={y}>{y}</MenuItem>)}
            </Select>
            <Box sx={{ ml: 'auto', mr: -1, display: 'flex' }}>
              <IconButton aria-label="Previous month" onClick={decreaseMonth} sx={navSx}><ChevronLeft /></IconButton>
              <IconButton aria-label="Next month" onClick={increaseMonth} sx={navSx}><ChevronRight /></IconButton>
            </Box>
          </Box>
        )}
      />
      <Box sx={{ px: 1.5, pt: 0.25, pb: 2, textAlign: 'right' }}>
        <Button variant="text" onClick={onClose} sx={{ textTransform: 'none', fontWeight: 400, minWidth: 100, mr: 0.75 }}>Cancel</Button>
        <Button variant="text" onClick={keep} sx={{ textTransform: 'uppercase', fontWeight: 700, minWidth: 100 }}>OK</Button>
      </Box>
    </Popover>
  );
}

const navSx = { width: 40, height: 40, color: 'var(--color-on-surface-variant)', '&:hover': { color: 'var(--color-primary)' } };

/** The admin's calendar styles (DatePicker.styles.ts StyledPopover), its rem values at its 10px root. */
const calendarSx = {
  '& .react-datepicker': {
    fontSize: 14, lineHeight: '20px', letterSpacing: '0.25px', fontFamily: 'inherit', bgcolor: 'transparent', border: 'none', borderRadius: 0, px: 1.5, color: 'var(--color-on-surface)',
  },
  '& .react-datepicker__header': { bgcolor: 'transparent', borderBottom: 'none', p: 0 },
  '& .react-datepicker__day-names, & .react-datepicker__week': { display: 'flex' },
  '& .react-datepicker__day-names': { mb: 1 },
  '& .react-datepicker__day-name': { width: 40, m: 0, color: 'var(--color-outline)' },
  '& .react-datepicker__month': { m: 0 },
  '& .react-datepicker__day': {
    width: 40, height: 40, display: 'flex', justifyContent: 'center', alignItems: 'center', borderRadius: '50%', m: '4px 0', color: 'var(--color-on-surface)',
    '&:hover': { bgcolor: 'var(--state-layer-on-surface-008)', borderRadius: '50%' },
  },
  '& .react-datepicker__day--keyboard-selected': { bgcolor: 'transparent' },
  '& .react-datepicker__day--today:not(.react-datepicker__day--selected):not(.react-datepicker__day--outside-month)': {
    border: '1px solid var(--color-primary)', fontWeight: 400, color: 'var(--color-primary)',
  },
  '& .react-datepicker__day--selected, & .react-datepicker__day--selected:hover': {
    borderRadius: '50%', bgcolor: 'var(--color-primary)', fontWeight: 700, color: 'var(--color-on-primary)',
  },
  '& .react-datepicker__day--outside-month': { bgcolor: 'transparent', color: 'transparent', pointerEvents: 'none' },
};

/** The admin's time picker: every 15 minutes, in a list under the field; a click picks and closes. */
function TimePopover({ anchor, value, onCommit, onClose }: { anchor: HTMLElement; value: TimeStr; onCommit: (v: TimeStr) => void; onClose: () => void }) {
  const selected = atTime('2000-01-01', value);
  return (
    <Popover
      open
      anchorEl={anchor}
      disableRestoreFocus
      onClose={onClose}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
      transformOrigin={{ vertical: 'top', horizontal: 'left' }}
      slotProps={{ paper: { role: 'dialog', 'aria-label': 'Select time', sx: { ...popoverPaper, borderRadius: '12px', mt: '2px', width: anchor.offsetWidth, ...timeSx } } as object }}
    >
      <DatePicker
        inline
        selected={selected}
        showTimeSelect
        showTimeSelectOnly
        timeIntervals={15}
        timeFormat="HH:mm"
        onChange={(d: Date | null) => {
          if (!d) return;
          onCommit(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);
          onClose();
        }}
      />
    </Popover>
  );
}

/** The admin's time list styles (TimePicker.styles.ts StyledTimePickerWrapper). */
const timeSx = {
  '& .react-datepicker': { width: '100%', border: 'none', borderRadius: '12px', bgcolor: 'transparent', fontFamily: 'inherit' },
  '& .react-datepicker__header--time': { display: 'none' },
  '& .react-datepicker__time-container': { float: 'none', width: 'auto', border: 'none' },
  '& .react-datepicker__time-container .react-datepicker__time': { bgcolor: 'transparent', borderRadius: '12px' },
  '& .react-datepicker__time-container .react-datepicker__time .react-datepicker__time-box': { width: 'auto', minWidth: 120, m: 0, p: '8px 2px 8px 0' },
  '& .react-datepicker__time-list': { p: '0 2px 0 4px !important', boxSizing: 'border-box', overflowY: 'auto', height: '240px !important' },
  '& li.react-datepicker__time-list-item': {
    display: 'flex', alignItems: 'center', justifyContent: 'start', height: 'auto !important', p: '10px 16px !important', fontSize: 16, lineHeight: '24px',
    color: 'var(--color-on-surface)', borderRadius: '4px',
    '&:hover': { bgcolor: 'color-mix(in srgb, var(--color-on-secondary-container) 8%, transparent) !important' },
  },
  '& li.react-datepicker__time-list-item--selected, & li.react-datepicker__time-list-item--selected:hover': {
    bgcolor: 'var(--color-primary-container) !important', color: 'var(--color-on-surface) !important', fontWeight: '400 !important',
  },
};

export const DateField = ({ label, value, onChange, error }: { label: string; value: DateStr; onChange: (v: DateStr) => void; error?: boolean }) => (
  <PickerField kind="date" label={label} shown={fmtDateStr(value)} value={value} onChange={onChange} error={error} />
);

export const TimeField = ({ label, value, onChange, suffix, error }: { label: string; value: TimeStr; onChange: (v: TimeStr) => void; suffix?: string; error?: boolean }) => (
  <PickerField kind="time" label={label} shown={suffix ? `${value} ${suffix}` : value} value={value} onChange={onChange} error={error} />
);

export function NumberField({ label, value, min, max, onChange, error }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void; error?: boolean }) {
  return (
    <TextField
      fullWidth
      type="number"
      label={label}
      error={error}
      value={Number.isFinite(value) ? value : ''}
      onChange={(e) => onChange(e.target.value === '' ? NaN : Number(e.target.value))}
      slotProps={{ htmlInput: { min, max, inputMode: 'numeric' } }}
      sx={fieldSx}
    />
  );
}
