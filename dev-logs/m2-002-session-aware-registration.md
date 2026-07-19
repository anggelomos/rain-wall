# M2-002: Session-aware content registration
2026-Jul-18_02:00

## Context

The pre-hide script prevents blocked pages from flashing before RainWall makes
an access decision, but applying it during an active productive session would
hide pages that should open normally.

## Goal

Preserve pre-paint blocking without interfering with active productive access
or exact allowed hosts.

## Decision

Keep one runtime content-script registration across all enabled managed domains.
Create deterministic per-domain pre-hide registrations, excluding exact allowed
hosts, and omit the pre-hide registration for domains with an active or warning
productive session. Reconcile registrations whenever settings or session state
changes.

## Alternatives considered

- Let the content script reveal every productively allowed page after pre-hide.
  Rejected because it still produces avoidable hidden-page latency.
- Unregister all RainWall scripts during productive access. Rejected because
  session timers, title behavior, and expiry handling still require runtime code.
- Use one pre-hide registration for every domain. Rejected because Chrome cannot
  selectively suspend one domain within that registration.

## Reasoning

Per-domain pre-hide identities allow narrow suspension while the shared runtime
registration keeps enforcement and session behavior consistent.

## Risks and implications

Registration reconciliation is part of the session transition path and must be
repaired during service-worker initialization if Chrome state drifts.

## Follow-ups

Revisit registration granularity when host permissions move from `<all_urls>`
to optional user-granted origins.

## References

- `background/registration-manager.js`
- `background/background.js`
- `content/prehide.js`
