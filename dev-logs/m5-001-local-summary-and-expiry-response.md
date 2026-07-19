# M5-001: Local summary and productive expiry response

## Goal

Make productive expiry a deliberate checkpoint while providing a lightweight
view of today's RainWall activity without introducing the M6 backend.

## Decision

Productive expiry uses a modal softblock over the still-visible page. The panel
shows the running intention, requires a new progress note to extend, reuses the
shared duration control, and offers an all-or-cancel close action that lists
every matching tab. Expiry also installs a pause guard in every currently
available frame of only the tab where the productive session began. The guard pauses HTML audio and video,
prevents playback restarts while the softblock is active, and is removed without
automatically resuming media when the session is extended. The popup summary derives five metrics from canonical local
events since local midnight: cravings logged, productive sessions, distraction
sessions, productive minutes, and distraction minutes.

## Alternatives considered

- Return to the full opaque entry blocker on productive expiry. Rejected
  because the productive specification intentionally preserves task context.
- Close only the current tab. Rejected because productive access is
  domain-scoped across Chrome windows.
- Store a separate mutable daily counter. Rejected because canonical events are
  already the source of truth and avoid counter drift.

## Consequences

- Planned session minutes are summarized rather than measured active-use time.
- The temporary 20-second option remains visible during M5 testing.
- Webhook-backed or long-term analytics can replace the local aggregation in a
  later milestone without changing the current event records.
