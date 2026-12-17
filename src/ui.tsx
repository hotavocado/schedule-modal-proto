// The controls the Figma frames are made of, as MUI components under the builder's theme (src/theme): a two-way
// segmented control, a switch, outlined fields (select, date, time, number) and day chips, on a light card.
import { useRef, useState, type ReactNode } from 'react';
import { Box, FormControlLabel, IconButton, InputAdornment, MenuItem, Switch, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import Check from '@mui/icons-material/Check';
import CalendarToday from '@mui/icons-material/CalendarTodayOutlined';
import Schedule from '@mui/icons-material/ScheduleOutlined';
import { WEEKDAYS, fmtDateStr, parseDateStr, parseTimeStr, type DateStr, type TimeStr } from './model';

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

export function SelectField({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (v: string) => void }) {
  return (
    <TextField select fullWidth label={label} value={value} onChange={(e) => onChange(e.target.value)} sx={fieldSx}>
      {options.map((o) => <MenuItem key={o} value={o}>{o}</MenuItem>)}
    </TextField>
  );
}

/**
 * A date or time, always shown the way the frames show it ("Wed, 16 Dec 2026", "05:00 (Next day)"). A click on the field
 * or its icon opens the browser's own picker on a hidden native input, and what is picked comes back in that format.
 * Where the browser cannot open its picker from script, the field takes typing instead ("20 Dec 2026", "2026-12-20",
 * "07:45"), read on Enter or when it loses focus; anything it cannot read leaves the value as it was. Either way the
 * visible text never takes the browser's format.
 */
const CAN_SHOW_PICKER = typeof HTMLInputElement !== 'undefined' && 'showPicker' in HTMLInputElement.prototype;

function PickerField({ kind, label, shown, value, onChange, error }: { kind: 'date' | 'time'; label: string; shown: string; value: string; onChange: (v: string) => void; error?: boolean }) {
  const native = useRef<HTMLInputElement>(null);
  const visible = useRef<HTMLInputElement>(null);
  const [typing, setTyping] = useState(!CAN_SHOW_PICKER);
  /** What is being typed, while the field has focus in typing mode; null otherwise. */
  const [draft, setDraft] = useState<string | null>(null);
  const open = () => {
    if (typing) return visible.current?.focus();
    try {
      native.current?.showPicker();
    } catch {
      setTyping(true);
      visible.current?.focus();
    }
  };
  const commit = () => {
    if (draft === null) return;
    const v = kind === 'date' ? parseDateStr(draft) : parseTimeStr(draft);
    if (v) onChange(v);
    setDraft(null);
  };
  return (
    <Box sx={{ position: 'relative' }}>
      <TextField
        fullWidth
        label={label}
        value={draft ?? shown}
        error={error}
        inputRef={visible}
        onClick={typing ? undefined : open}
        onFocus={() => typing && setDraft(kind === 'date' ? shown : value)}
        onChange={(e) => typing && setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (typing) {
            if (e.key === 'Enter') (e.preventDefault(), commit());
            // Escape drops what was typed and stays in the modal; with nothing being typed it closes the modal as usual.
            if (e.key === 'Escape' && draft !== null) (e.stopPropagation(), setDraft(null));
          } else if (e.key === 'Enter' || e.key === ' ') (e.preventDefault(), open());
        }}
        sx={{ ...fieldSx, '& input': { cursor: typing ? 'text' : 'pointer' } }}
        slotProps={{
          htmlInput: typing ? { 'aria-description': kind === 'date' ? 'Type a date, for example 20 Dec 2026' : 'Type a time, for example 07:45' } : { readOnly: true, 'aria-haspopup': 'dialog' },
          input: {
            endAdornment: (
              <InputAdornment position="end">
                {/* Its own click only: bubbling to the field would open the picker a second time, which throws. */}
                <IconButton edge="end" aria-label={`Choose ${label.toLowerCase()}`} onClick={(e) => (e.stopPropagation(), open())} size="small">
                  {kind === 'date' ? <CalendarToday /> : <Schedule />}
                </IconButton>
              </InputAdornment>
            ),
          },
        }}
      />
      <input
        ref={native}
        type={kind}
        tabIndex={-1}
        aria-hidden="true"
        value={value}
        onChange={(e) => e.target.value && onChange(e.target.value)}
        style={{ position: 'absolute', left: 0, bottom: 0, width: 1, height: 1, opacity: 0, pointerEvents: 'none', border: 0, padding: 0 }}
      />
    </Box>
  );
}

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
