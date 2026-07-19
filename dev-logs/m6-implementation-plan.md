# RainWall M6: Backend sync, QA, and release polish

## Scope

- Add popup configuration for an HTTP(S) n8n webhook URL.
- Upgrade local events to the canonical payload and delivery record contract.
- POST canonical payloads with stable event IDs and retain local delivery state.
- Retry failed delivery after 5, 10, and 30 minutes, then 1 hour, 6 hours,
  and daily until the event is 30 days old.
- Run daily retention, prune synced records older than 14 days, and keep no
  more than 1,000 synced records.
- Complete regression checks and produce the distributable package.

## Non-goals

- Authentication, accounts, or a hosted RainWall backend.
- n8n workflow creation or server-side idempotency implementation.
- A user-facing event-history or retry-debugging interface.

## Acceptance criteria

- Every event is stored locally before it becomes eligible for delivery.
- Only the canonical payload is posted; delivery metadata stays local.
- Failed events retain their event ID and retry without blocking overlay flows.
- An empty webhook URL disables network delivery without deleting queued data.
- Retention never deletes an event that is still eligible for retry.
- Existing flat local records remain readable during migration.
