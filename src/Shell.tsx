// What both iterations share: the "Create Activity Schedule" frame around the Availability tab's cards.
import { useState, type ReactNode } from 'react';
import { Box, Button, Chip, Dialog, IconButton, Tab, Tabs, Typography } from '@mui/material';
import Close from '@mui/icons-material/Close';
import EventBusy from '@mui/icons-material/EventBusyOutlined';
import { Card, Helper, Lead, SelectField } from './ui';

export const ACTIVITIES = ['To-Be Mood', 'Daily Check-in', 'Sleep Diary'];
export const SUBMISSION_LIMITS = ['As many times as they want', 'Once'];

export interface ShellProps {
  iteration: 3 | 4;
  editing: boolean;
  activity: string;
  submissionLimit: string;
  onActivity: (v: string) => void;
  onSubmissionLimit: (v: string) => void;
  /** Problems that stop Save, in the words the modal shows; empty when it can save. */
  errors: string[];
  onSave: () => void;
  onRemove: () => void;
  onClose: () => void;
  children: ReactNode;
}

const TABS = ['Availability', 'Timers', 'Notifications'] as const;

export function Shell({ iteration, editing, activity, submissionLimit, onActivity, onSubmissionLimit, errors, onSave, onRemove, onClose, children }: ShellProps) {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Availability');
  const [tried, setTried] = useState(false);
  return (
    <Dialog
      open
      onClose={onClose}
      aria-labelledby="modal-title"
      scroll="body"
      slotProps={{ paper: { sx: { width: 660, maxWidth: 'calc(100% - 32px)', m: 2, borderRadius: '28px', bgcolor: 'var(--color-surface)', backgroundImage: 'none' } } }}
    >
      <Box sx={{ position: 'relative', px: 4, pt: 4 }}>
        <Typography id="modal-title" component="h2" sx={{ fontSize: 24, pr: 6 }}>
          {editing ? 'Edit Activity Schedule' : 'Create Activity Schedule'}
        </Typography>
        <Chip label={`Iteration ${iteration}`} size="small" sx={{ mt: 1, bgcolor: 'var(--color-tertiary-container)', color: 'var(--color-on-tertiary-container)' }} />
        <IconButton aria-label="Close" onClick={onClose} sx={{ position: 'absolute', top: 20, right: 20 }}>
          <Close />
        </IconButton>
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 1 }}>
          <Button variant="tonal" startIcon={<EventBusy />} onClick={onRemove}>
            Remove Event
          </Button>
        </Box>
        <Box sx={{ mt: 3 }}>
          <SelectField label="Activity*" value={activity} options={ACTIVITIES} onChange={onActivity} />
        </Box>
      </Box>
      <Tabs value={tab} onChange={(_, v) => setTab(v)} centered sx={{ mt: 2, borderBottom: '1px solid var(--color-outline-variant)' }}>
        {TABS.map((t) => <Tab key={t} value={t} label={t} id={`tab-${t}`} aria-controls="schedule-tabpanel" />)}
      </Tabs>
      {/* The frames' colour scheme (4571:12897): light cards on a grey section under the tabs; Save sits below it on the dialog. */}
      <Box role="tabpanel" id="schedule-tabpanel" aria-labelledby={`tab-${tab}`} sx={{ bgcolor: 'var(--color-surface-1)', px: 4, py: 3, display: 'grid', gap: 3 }}>
        {tab === 'Availability' ? (
          <>
            {children}
            <Card>
              <Lead>While the activity is available, the user can submit it:</Lead>
              <SelectField label="Submission limit" value={submissionLimit} options={SUBMISSION_LIMITS} onChange={onSubmissionLimit} />
            </Card>
          </>
        ) : (
          <Card>
            <Lead>{tab} is not in this prototype.</Lead>
            <Helper>The Figma frames design only the Availability tab.</Helper>
          </Card>
        )}
      </Box>
      <Box sx={{ px: 4, py: 3, display: 'grid', gap: 3 }}>
        {tried && errors.length > 0 && (
          <Box role="alert" sx={{ bgcolor: 'var(--color-error-container)', color: 'var(--color-on-error-container)', borderRadius: '12px', px: 2, py: 1.5, display: 'grid', gap: 0.5 }}>
            {errors.map((e) => <Typography key={e} sx={{ fontSize: 15 }}>{e}</Typography>)}
          </Box>
        )}
        <Box sx={{ display: 'flex', justifyContent: 'center' }}>
          <Button variant="contained" sx={{ minWidth: 144 }} onClick={() => { setTried(true); if (!errors.length) onSave(); }}>
            Save
          </Button>
        </Box>
      </Box>
    </Dialog>
  );
}
