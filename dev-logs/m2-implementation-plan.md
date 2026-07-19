# RainWall M2: Background-owned sessions and blocking

## Summary

Deliver the session authority and flicker-free blocking path that M1 prepared:
background-owned session records, alarm-backed lifecycle enforcement, access
decisions, and a minimal in-page block/running UI. M3 and M4 retain ownership
of the interactive productive-entry and RAIN flows; M2 exposes their tested
background message APIs without introducing temporary start controls.

## Implementation slices

### 1. Session authority and alarms

- Store `activeSessions` in `chrome.storage.local` through one serialized
  mutation queue.
- Validate session starts against canonical synced settings and the calling
  tab URL. Productive sessions are domain-scoped and dual-use only;
  distraction sessions are attached-tab scoped.
- Recreate warning and expiry alarms on worker start. Warning is five minutes
  before expiry (or immediately for shorter sessions).
- Test starts, access decisions, replacement, warning, extension, expiry,
  restart repair, attached-tab cleanup, and expiry URL revalidation.

### 2. Background integration and registration state

- Add `tabs` and `alarms` permissions, wire runtime messages and tab/alarm
  listeners, and notify affected managed tabs after session transitions.
- Reconcile dynamic registrations using settings plus active productive
  sessions: runtime stays registered; pre-hide is omitted only for an active
  productive domain.

### 3. Managed-host content behavior

- Replace M1's self-revealing runtime placeholder with an access check at
  `document_start`.
- Fail open on a missing/malformed response, mount the blocking UI in a closed
  shadow root when access is denied, and show a separate lightweight running
  countdown when access is granted by a session.
- Re-check after same-document navigation and background session updates.

### 4. Verification

- Run `node --test` and package/syntax checks.
- Reload the unpacked extension and perform the M2 manual QA cases in the
  flicker-free blocking and session-lifecycle specs, including registration
  state, warnings, attached-tab navigation, restart recovery, and fail-open
  behavior.

## Acceptance criteria

- The background is authoritative; content scripts do not recreate matching or
  session lifecycle rules.
- A service-worker sleep or failed access message never leaves a page blank.
- Productive access applies to matching tabs; distraction access applies only
  to its attached tab.
- Leaving the attached distraction tab's domain ends its session. Expiry
  re-reads that tab's URL before any close attempt.
- M3/M4 UI flows remain out of scope, but their start and extension message
  contracts are ready and covered by tests.
