# M6-002: Event boundaries and idempotent delivery
2026-Jul-18_02:00

## Context

Session actions can produce both a user-facing log event and a lifecycle event,
while repeated UI actions or overlapping delivery passes can accidentally make
the backend appear to receive duplicates.

## Goal

Make the boundary between declining, starting, and delivering a session event
explicit and prevent accidental repeat processing.

## Decision

Declining before a distraction session starts emits exactly one
`craving_logged` event and never emits `session_started`. A successful session
start emits its mode-specific log followed by `session_started`. Overlay actions
are locked while their asynchronous request is pending, event-store writes and
delivery passes are serialized, and webhook consumers receive a stable
`eventId` for idempotency.

## Alternatives considered

- Treat every pair of events from one interaction as a duplicate. Rejected
  because the log and lifecycle records describe different facts.
- Deduplicate only by event type. Rejected because legitimate repeated events
  share types and accidental repeats can have different types.
- Rely only on button disabling. Rejected because delivery and storage can race
  independently of the UI.

## Reasoning

Explicit event policy functions make the intended event set testable, while
serialization and stable identities protect each asynchronous boundary without
discarding legitimate lifecycle information.

## Risks and implications

Webhook receivers should still enforce uniqueness by `eventId` because network
delivery is at least once. An actually started session intentionally produces
more than one event.

## Follow-ups

Consider adding a user-visible delivery audit if remote troubleshooting becomes
necessary.

## References

- `shared/event-policy.js`
- `shared/event-store.js`
- `background/event-sync.js`
- `content/content.js`

