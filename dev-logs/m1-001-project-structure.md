# M1-001: Establish the project structure
2026-Jun-21_12:14

## Context

RainWall v2 was documentation-only when Milestone 1 implementation began. The
project needed stable directories before adding extension entry points and
feature modules.

## Goal

Define a minimal structure that separates extension runtime contexts, keeps
shared logic testable, and does not introduce files for later milestones.

## Decision

Create top-level `background`, `content`, `popup`, `shared`, `tests`, and
`icons` directories.

Each directory initially contains only a `.gitkeep` file. Functional files will
be added when their contracts and contents are implemented.

The intended boundaries are:

- `background/` for the Manifest V3 service worker and Chrome-facing background
  modules.
- `content/` for dynamically registered runtime and pre-hide scripts and
  styles.
- `popup/` for the extension popup interface.
- `shared/` for browser-ready ES modules shared by compatible extension
  contexts.
- `tests/` for automated tests of pure logic.
- `icons/` for packaged extension artwork.

## Alternatives considered

- Keep all JavaScript at the repository root. This was rejected because it
  obscures the different Chrome runtime contexts.
- Create deeper feature directories immediately. This was postponed because
  there is not enough implementation yet to justify more nesting.
- Scaffold all expected files now. This was rejected because empty session,
  alarm, messaging, webhook, queue, and retention modules would prematurely
  define later milestones.

## Reasoning

The structure is small but gives each extension context a clear home. A
dedicated `shared/` boundary prevents domain matching, settings validation, and
match-pattern construction from drifting between the popup and background.
Keeping only `.gitkeep` files makes this commit structural and leaves file-level
design to the corresponding implementation changes.

## Risks and implications

- Content scripts cannot directly import the ES modules intended for the popup
  and module service worker; shared behavior needed by content scripts must be
  delivered through messaging or designed separately.
- The directories communicate intended ownership but do not enforce it.
- Packaging instructions must be updated when functional v2 files replace the
  old extension layout.

## Follow-ups

- Add the M1 manifest and minimal extension entry points.
- Add pure domain matching, settings schema, and match-pattern modules with
  tests.
- Add dynamic registration and popup implementation as their M1 changes are
  developed.

## References

- `docs/plans_and_specs/rainwall-v2-plan.html`
- `docs/plans_and_specs/rainwall-v2-domain-matching-spec.html`
- `docs/plans_and_specs/rainwall-v2-flicker-free-blocking-spec.html`

