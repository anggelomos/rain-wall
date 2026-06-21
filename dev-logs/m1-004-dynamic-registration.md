# M1-004: Derive persistent registrations from synced settings
2026-Jun-21_14:16

## Context

RainWall must execute only on enabled blocked domains while still holding broad
host permission for the user-configurable blocklist. Runtime and pre-hide
registrations must stay synchronized with settings across service-worker sleep,
extension reloads, and popup changes.

## Goal

Compile canonical settings into deterministic Chrome content-script
registrations and reconcile only the browser state that changed.

## Decision

Use one persistent runtime registration across all enabled blocked domains and
one persistent pre-hide registration per enabled domain.

- Runtime ID: `rainwall-managed-hosts`
- Pre-hide ID prefix: `rainwall-prehide-`
- Blocked-domain pattern: `*://*.example.com/*`
- Exact allowed-host exclusion: `*://allowed.example.com/*`
- Run time: `document_start`
- Persistence: `persistAcrossSessions: true`

Allowed hosts become exclusions only for blocked rules that cover them.
Uncovered allowed hosts remain stored but do not create registrations.

Reconciliation:

- Reads currently registered scripts.
- Ignores scripts not owned by RainWall registration IDs.
- Registers missing descriptors.
- Updates changed descriptors.
- Unregisters stale RainWall descriptors.
- Performs no Chrome writes when desired and current state match.
- Treats browser-reordered descriptor arrays as equivalent.

The service worker reconciles on startup, install/update, and relevant
`chrome.storage.sync` changes. Reconciliation requests are serialized and
failures are logged.

Until M2 supplies the access check and overlay, pre-hide includes a one-second
safety cleanup and the runtime script immediately removes the blocking
attribute. This makes M1 fail open even if registration ordering or background
work fails.

## Alternatives considered

- Declare a static `<all_urls>` content script. Rejected because unmanaged pages
  should execute no RainWall code.
- Unregister all scripts and register from scratch after every change. Rejected
  because it creates an avoidable coverage gap and unnecessary browser writes.
- Combine runtime and pre-hide into one registration. Rejected because later
  productive sessions suspend pre-hide per domain while runtime behavior stays
  active.
- Leave M1 pre-hide active until the overlay exists. Rejected because it would
  intentionally blank blocked sites before M2 can provide a usable interface.

## Reasoning

Deterministic descriptors make browser registrations derived state rather than
a second source of truth. A pure planner provides test coverage without Chrome,
while the adapter remains a thin translation to `chrome.scripting`.
Incremental operations preserve coverage and avoid touching unrelated dynamic
scripts.

## Risks and implications

- A managed page may be blank for up to one second in M1 if the runtime script
  does not clear pre-hide immediately.
- Unregistering a script does not remove artifacts already injected into open
  pages; later slices must explicitly message or clean existing tabs.
- Registration API failures leave browsing open but may leave stale derived
  registrations until the next reconciliation trigger.
- M1 has no productive-session state, so every enabled domain receives pre-hide.

## Follow-ups

- Replace temporary fail-open cleanup with the M2 access-check and overlay flow.
- Suspend only per-domain pre-hide registrations during productive sessions.
- Add explicit existing-tab cleanup when settings or session state changes.

## References

- `docs/plans_and_specs/rainwall-v2-flicker-free-blocking-spec.html`
- `docs/plans_and_specs/rainwall-v2-domain-matching-spec.html`
- `dev-logs/m1-implementation-plan.md`
