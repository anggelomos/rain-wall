# M4-001: Use cyclic sighing as the RAIN Allow exercise
2026-Jul-09_21:05

## Context

The RAIN Allow step requires an adjustable physiological-sigh exercise, but
the original plan did not set a default rhythm or length.

## Decision

Use cyclic sighing: a nasal inhale, a short second nasal inhale, and a slow
extended mouth exhale. The overlay defaults to the five-minute research
protocol while offering 3/5/7 minute practice lengths, gentle pace cues, and
breaths-per-set controls.

## Reasoning

The research protocol provides a defensible default while still allowing users
to choose a manageable practice. The UI states the sequence plainly and avoids
medical claims.

## References

- `dev-logs/m4-implementation-plan.md`
- Stanford Medicine cyclic sighing report
- `docs/plans_and_specs/rainwall-v2-plan.html`
