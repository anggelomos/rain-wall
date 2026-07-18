# RainWall M5: Productive softblock and daily summary

## Scope

- Softblock every matching tab when a productive domain session expires.
- Require a progress note before extending, then reschedule the productive
  session for the selected duration.
- Keep the temporary 20-second option available for extension testing.
- Confirm before ending the session and closing every matching domain tab
  across all Chrome windows, including pinned tabs.
- Add a popup Today summary for cravings, productive and distraction sessions,
  and planned time in each mode.

## Non-goals

- Webhook delivery, retries, retention, and remote summaries remain M6.
- The Today summary is derived from local canonical events and is not a
  historical analytics dashboard.

## Implementation sequence

1. Complete productive expiry, extension, close-all, and event transitions.
2. Render the blocking progress panel and tab-list confirmation.
3. Aggregate current-day local events in the popup.
4. Run automated, packaging, and manual browser QA.

## Acceptance criteria

- An expired productive session leaves the site visible but dimmed and blocks
  all normal interaction in every matching tab.
- Extension remains disabled until progress is non-empty and restores access
  across matching tabs when successful.
- Close-all identifies and lists every matching tab before confirmation.
- The popup summary excludes events before the current local day.
- Existing M1-M4 behavior and automated tests remain green.
