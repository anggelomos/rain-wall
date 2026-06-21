# RainWall M1: Vertical-Slice TDD Plan

## Summary

Deliver a loadable MV3 extension with tested domain behavior, canonical synced settings, safe dynamic registration, and a complete popup site manager.

Each slice follows: failing tests → minimal implementation → refactor → QA → decision log → user review → commit.

## Planning documentation

- Keep this plan at `dev-logs/m1-implementation-plan.md`.
- Store future milestone plans in `dev-logs/m{n}-implementation-plan.md`;
  numbered `m1-###-*.md` files remain decision logs.
- Update this plan if implementation materially changes the agreed scope,
  sequence, testing, or acceptance criteria.

## Implementation slices

### 1. Loadable extension shell

- Add ESM `package.json` using `node --test`.
- Add an MV3 manifest with module service worker, popup, `storage`, `scripting`, and `<all_urls>`.
- Add minimal background, popup, runtime-content, and pre-hide entries.
- Defer `tabs` and `alarms` until M2.
- Verify Chrome loads without errors.
- Review and commit separately.

### 2. Domain rules

Write failing tests before implementation:

- Trim whitespace and lowercase input.
- Strip ports, paths, queries, and fragments.
- Add `https://` when the scheme is absent.
- Remove exactly one leading `www.`.
- Reject empty, malformed, spaced, and single-label hosts.
- Preserve valid multi-part domains without public-suffix inference.
- Match exact domains and descendants without substring matches.
- Give exact allowed hosts precedence without allowing descendants.
- Detect duplicates and covered narrower rules.
- Replace all covered narrower rules when adding a wider rule.
- Detect duplicate allowed hosts.

Implement pure ESM normalization, coverage, matching, and addition-classification interfaces.

Add `m1-002-domain-rules.md`, review, and commit.

### 3. Canonical settings and storage

Use canonical settings:

```js
{
  blockedSites: [],
  allowedHosts: [],
  webhookUrl: "",
  timerPosition: "top-right"
}
```

Test immutable defaults, field-level repair, normalization, deduplication, overlap repair, category transitions, tracker-label defaults, title-replacement validation, canonical flags, unknown-field removal, and invalid-rule dropping.

Implement a Chrome-free schema module and thin serialized `chrome.storage.sync` adapter. Store webhook and timer defaults without exposing their controls. Do not use local storage.

Add `m1-003-settings-contract.md`, review, and commit.

### 4. Dynamic registration

Test pure planning for wildcard patterns, exact covered exclusions, disabled rules, runtime and pre-hide descriptors, and incremental reconciliation.

Reconcile on startup, install/update, and relevant sync changes using `document_start` and `persistAcrossSessions: true`.

M1 remains fail-open:

- Pre-hide applies its attribute and packaged CSS.
- Pre-hide clears its own attribute in a microtask before first paint.
- A one-second safety cleanup remains as a fail-open fallback.
- Runtime and pre-hide registrations do not depend on cross-registration
  execution order.
- Registration failures never intentionally block browsing.

Before the popup exists, manually seed `chrome.storage.sync` through service-worker DevTools. Inspect registered scripts and verify creation, exclusions, updates, removals, and fail-open behavior on managed and unmanaged pages.

Add `m1-004-dynamic-registration.md`, review, and commit.

### 5. Complete popup site manager

Build a tested pure state-transition model, then vanilla HTML/CSS/ESM UI.

Support:

- Add, remove, and recategorize blocked sites. M1 does not expose pause/resume;
  removing a site is the user-facing way to stop blocking it.
- Display normalized domains.
- Reject duplicates and covered narrower rules.
- Replace covered narrower rules with an explanatory message.
- Add/remove exact allowed hosts independently.
- Keep canonical dual-use tracker-label defaults without exposing an M1 editor.
- Show title-replacement controls only for dual-use rules and only inside a collapsed-by-default `Advanced configuration` disclosure; expose no title-replacement controls in the normal site editor.
- Within that disclosure, configure the optional regex replacement, force
  global matching, and provide a default-on case-insensitive toggle. Saving an
  empty pattern disables title replacement.
- Preview using editable `Test preview title - Rainwall`.
- Show transformed output, validation errors, or `No match: title will stay unchanged`.
- Persist only valid actions and show concrete inline feedback.

Test every pure state transition, including category-based removal/gating of advanced configuration. Manually test disclosure behavior, keyboard interaction, popup reopening, sync persistence, and resulting registration changes.

Add `m1-005-popup-site-manager.md`, review, and commit.

### 6. Integration and documentation

- Run all tests and syntax checks.
- Load the unpacked extension and verify storage, popup, registrations, exclusions, failure behavior, and extension error logs.
- Review the root README's development, testing, and QA instructions against
  the completed milestone.
- Update the packaging command for v2 and remove `intercept_page`.
- Remove `.gitkeep` files once directories contain real files.
- Update the milestone plan if implementation changes the agreement.
- Perform final review and commit.

## Acceptance criteria and assumptions

- No third-party dependencies or bundler.
- M1 never leaves a page hidden or intentionally blocked.
- Domain, popup, and registration behavior match the canonical specs.
- Settings survive popup and extension reloads.
- Dynamic registrations converge to enabled stored rules.
- Allowed hosts survive blocked-rule deletion.
- Invalid stored fields are repaired individually; invalid rules are dropped.
- No schema version is added yet.
- No M2+ sessions, alarms, overlay, webhook delivery, event queue, retention, or summary behavior is implemented.
