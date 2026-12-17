# Schedule modal prototype: Iteration 3 vs Iteration 4

A clickable prototype of the Curious Admin **Create Activity Schedule** modal, made to compare two design
iterations for M2-11276 (future assessments that stay open for more than 24 hours).

**Live:** https://hotavocado.github.io/schedule-modal-proto/

Pick **Iteration 3** or **Iteration 4**, click **Create schedule**, fill the Availability tab and **Save**. The
schedule's availability windows appear on the calendar below, by **Week** or by **Month**. Use the arrows to move
between weeks or months, and click a window or a schedule's pencil to edit it. Schedules are kept in your browser only.

## The two iterations

Both separate the submission limit ("While the activity is available, the user can submit it") from the
availability window, and both handle a non-recurring window of any length (for example Dec 1 to Dec 5, then
closed). They differ on recurring windows:

- **Iteration 3**: a recurring window is a start time and an end time. An earlier end time is on the next day, so a
  window can never be longer than 24 hours ("Recurring events cannot be longer than 24 hours").
- **Iteration 4**: a recurring window has its own length and repeats inside an availability period. Repeating by days,
  you set the first window by date and time (it can span days). Repeating by weeks, you pick the start days and a
  start time, and **Greater than 24-hour window** adds "Days after start". Overlapping windows stay continuously
  available.

The example values are the ones the frames use: Wed 16 Dec 2026 to Sun 27 Dec 2026, Mon and Thu.

## Source

- Design: [Figma, "Bugs and Fast Follows", page M2-11276](https://www.figma.com/design/NVP7wLyiN0U80HZI7w6UU0/Bugs-and-Fast-Follows?node-id=4540-62).
  The frames under the "Iteration 3" and "Iteration 4" labels settle the layout and copy. Only the Availability tab is
  designed, so Timers and Notifications show a placeholder.
- Look: the MERIT builder's theme, which is the Curious design system. `src/theme/theme.ts` (MUI theme) and
  `src/theme/colors.scss` (colour tokens) are copied from ChildMindInstitute/merit-js `apps/builder/src/styles` at
  19b0e0c. The Moderat font loads from the live builder and is not copied here, because it is licensed. Without it
  the page falls back to the system font.
- The calendar is not in the frames; its week and month views are the prototype's own.

## Develop

```sh
npm ci
npm run dev        # http://localhost:5173/schedule-modal-proto/
npm test           # the window rules (src/model.test.ts)
npm run build
```

Pushing to `main` deploys to GitHub Pages (`.github/workflows/pages.yml`).

## Scope

This is a prototype for comparing two designs, not production code. The tests cover the window rules and the
calendar's arithmetic (`src/model.test.ts`: both iterations' rules, the defaults, DST changes in New York, week and
month layout). They do not cover the components, `localStorage`, edit and remove, or keyboard and screen-reader
behaviour; those were checked by hand in Chrome.
