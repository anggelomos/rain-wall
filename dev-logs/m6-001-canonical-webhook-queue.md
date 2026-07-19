# M6-001: Canonical webhook queue and bounded local history

## Goal

Deliver RainWall events reliably to a user-configured n8n webhook without
losing offline activity or allowing local storage to grow forever.

## Decision

Store each event as separate `payload` and `delivery` objects. Webhook requests
contain only `payload`; retry identity is the stable `payload.eventId`.
Delivery is alarm-driven so user interactions never wait on the network. A
single retry alarm targets the earliest due event, while a daily alarm handles
retention and discarded-record deletion. Legacy flat events are canonicalized
when read and fully migrated on the next event-store write.

## Alternatives considered

- POST directly from overlay actions. Rejected because slow or unreachable
  servers would delay the user-facing flow and service-worker shutdown could
  interrupt untracked attempts.
- Delete records immediately after successful delivery. Rejected because the
  popup summary and local audit trail use the local history.
- Keep retry state inside the canonical payload. Rejected because delivery
  internals are not part of the n8n event schema.

## Consequences

- n8n must treat `eventId` as its idempotency key.
- Saving a webhook URL schedules all currently pending events immediately.
- Clearing the URL pauses delivery while preserving pending and retrying data.
