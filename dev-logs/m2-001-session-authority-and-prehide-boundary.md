# M2-001: Keep session authority in the background and pre-hide domain-scoped
2026-Jul-09_20:28

## Context

M1 registered a runtime script and independent pre-hide scripts from synced
site rules, but intentionally failed open because it had no session authority
or blocking UI.

## Goal

Add durable session control without granting a distraction session to other
tabs or creating a blank-page failure mode.

## Decision

Store `activeSessions` in `chrome.storage.local` behind one serialized
background mutation queue. The service worker owns access checks, session
creation, warning and expiry alarms, restart recovery, and attached-tab
cleanup. Keep runtime registration on all managed hosts. Remove pre-hide only
when an active or warning productive session grants a whole domain access;
never remove it for an attached-tab distraction session.

## Alternatives considered

- Keep session state in content scripts. Rejected because a Manifest V3 worker
  needs durable, cross-tab authority and content state cannot reliably recover
  alarms or attached-tab ownership.
- Suspend pre-hide for every active session. Rejected because a distraction
  session applies to one tab while the registration is global to the domain.
- Leave M1's microtask self-reveal fallback in place. Rejected because it
  would reveal a genuinely blocked page before the M2 overlay can mount.

## Reasoning

The queue makes concurrent access claims and lifecycle events atomic. Productive
sessions may grant every matching tab, so their pre-hide can be suspended while
the runtime remains available for countdown and expiry. A distraction session
must retain global pre-hide coverage so another tab reaches the normal overlay;
only the owning tab is revealed after the background confirms its grant. Access
messaging fails open to avoid permanently blank pages when the worker is
unavailable.

## Risks and implications

The M2 overlay intentionally has no entry, progress, extension, or close-all
controls. Those APIs are tested and available to M3/M4, which own the final
user flows. Full loaded-extension verification still requires local Chrome QA.

## Follow-ups

- M3 provides productive entry and progress/extension controls.
- M4 provides the distraction RAIN flow and its session-start UI.
- Later event work records lifecycle events for webhook delivery.

## References

- `dev-logs/m2-implementation-plan.md`
- `docs/plans_and_specs/rainwall-v2-session-lifecycle-spec.html`
- `docs/plans_and_specs/rainwall-v2-flicker-free-blocking-spec.html`
- `background/session-manager.js`
