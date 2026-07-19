# M1-009: Make pre-hide reveal independent of registration order
2026-Jun-21_19:12

## Context

M1 registered the runtime script before each pre-hide script. The runtime
script removed the blocking attribute, while pre-hide added it. If Chrome
executed those registrations in registration order, the removal happened
before the attribute existed and the page remained hidden until the
one-second safety timeout.

Execution order across separate dynamic registrations is not a sound
coordination boundary even if descriptor order is changed.

## Goal

Keep M1 fail-open without an intentional blank-page flash and without relying
on cross-registration ordering.

## Decision

Make `content/prehide.js` own both sides of its temporary state:

- Set `data-rainwall-blocking="true"` at `document_start`.
- Queue removal in a microtask, before the browser can paint.
- Retain the one-second removal timeout as a safety fallback.

Remove attribute cleanup from `content/content.js`. The runtime registration
remains present for the M2 architecture but has no M1 reveal responsibility.

Add executable tests that run the packaged pre-hide script with a simulated
document and verify both the microtask reveal and timeout fallback.

## Alternatives considered

- Register pre-hide descriptors before runtime. Rejected as the sole fix
  because existing registration creation order may differ and separate dynamic
  registrations should not coordinate through execution order.
- Remove M1 pre-hide registrations entirely. Rejected because keeping the
  registration boundary exercises the M2 architecture and reconciliation
  behavior.
- Keep runtime cleanup as a second reveal path. Rejected because it obscures
  ownership and reintroduces the misleading impression that ordering matters.

## Reasoning

Self-contained setup and cleanup makes the behavior deterministic within one
script execution. The microtask preserves the pre-hide mechanism without
allowing the temporary state to survive to a normal paint in M1.

## Risks and implications

The M1 pre-hide interval is intentionally too short to hide asynchronous page
rendering. M2 will replace this temporary self-reveal with the real access
check and overlay lifecycle.

## Follow-ups

- Replace microtask reveal with the M2 access-check result.
- Keep the safety fallback for access-check or messaging failures.

## References

- `content/prehide.js`
- `content/content.js`
- `tests/prehide.test.js`
- `docs/plans_and_specs/rainwall-v2-flicker-free-blocking-spec.html`
