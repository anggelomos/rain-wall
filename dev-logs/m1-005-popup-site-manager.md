# M1-005: Keep popup mutations pure and configuration progressively disclosed
2026-Jun-21_14:54

## Context

The M1 popup must edit normalized blocking rules, allowed hosts, categories,
tracker labels, and optional title replacement without duplicating domain or
settings validation. Advanced productive-session configuration should not
overwhelm ordinary site management.

## Goal

Provide a complete, accessible site manager whose behavior is independently
testable and whose persisted output always follows the canonical settings
contract.

## Decision

Separate popup behavior into:

- A pure state-transition model that consumes canonical settings and returns
  `{ settings, notice }`.
- A DOM layer that renders settings, invokes transitions, and persists only
  successful changes through the serialized storage adapter.

The popup:

- Normalizes site and allowed-host input before display or persistence.
- Names duplicate and covering domains in concrete informational messages.
- Replaces covered narrower rules when a wider blocked domain is added.
- Keeps allowed hosts independent from blocked-rule deletion.
- Keeps canonical dual-use tracker-label defaults without exposing an editor.
- Removes tracker and title replacement when a rule becomes a distraction.
- Places all title-replacement controls inside a collapsed-by-default
  `Advanced configuration` disclosure shown only for dual-use rules.
- Treats an empty title-replacement pattern as disabled.
- Provides an editable preview with transformed, no-match, and invalid states.
- Uses native forms, labels, controls, disclosure, and an ARIA live notice.

## Alternatives considered

- Put mutation and validation directly in DOM event handlers. Rejected because
  behavior would be difficult to test and likely diverge from shared contracts.
- Show title-replacement controls in every site card. Rejected because the
  feature applies only to dual-use rules and is explicitly advanced.
- Persist every keystroke. Rejected because invalid intermediate regex and
  replacement values should remain local until the user saves.
- Add a DOM test framework. Rejected for M1 because the project has no
  dependencies; pure behavior tests plus real Chrome QA cover the boundary.

## Reasoning

Pure transitions let Node tests cover every mutation and rejection path without
a browser dependency. Reusing domain classification and canonical settings
keeps messages and stored results aligned with background registration.
Progressive disclosure preserves a compact everyday editor while keeping the
full productive-title configuration available.

## Risks and implications

- DOM rendering is manually verified in Chrome rather than automated with a DOM
  library. The roughly 400-line popup controller, including event delegation,
  confirmation rendering, preview wiring, and persistence coordination,
  therefore has no direct automated DOM coverage.
- Rerendering after a saved action collapses open advanced disclosures.
- Unsaved advanced-field edits are intentionally lost if the popup closes.
- Changing a productive rule to distractive drops its title replacement and
  resets its tracker-label default if changed back. The transition is covered
  by model tests, but the popup does not warn before discarding that
  productive-only configuration.
- The popup currently owns all M1 settings mutations; future writers must use
  the same serialized storage boundary.

## Follow-ups

- Add the M2 access and session controls without exposing advanced title fields
  outside their disclosure.
- Add automated browser-level tests only if UI complexity or regressions justify
  a dependency or browser harness; a lightweight DOM harness such as jsdom is
  the likely next step.
- Add a pre-change warning if productive-only configuration becomes common
  enough that accidental category changes are a meaningful risk.
- Add webhook, timer-position, and today-summary controls in their planned
  milestones.

## References

- `docs/plans_and_specs/rainwall-v2-plan.html`
- `docs/plans_and_specs/rainwall-v2-domain-matching-spec.html`
- `docs/plans_and_specs/rainwall-v2-productive-relabeling-spec.html`
- `dev-logs/m1-implementation-plan.md`
