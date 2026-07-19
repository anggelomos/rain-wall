# M3-001: Record local entry events and keep productive titles opt-in
2026-Jul-09_21:05

## Context

M2 can grant sessions but deliberately has no entry UI. M3 needs to make the
productive path usable while preserving the event and relabeling contracts.

## Goal

Turn a blocked dual-use page into a deliberate, locally recorded productive
entry without introducing webhook delivery or changing ordinary titles.

## Decision

The content overlay requires a craving note before either closing or entering.
The background records pending local event records for the entry and session
start, then starts the productive session. Productive title replacement runs
only when the site's configured replacement is valid; otherwise the title is
unchanged. A productive expiry uses the settled expired title.

## Alternatives considered

- Let users continue with an empty note. Rejected because it bypasses the
  product's intended moment of reflection.
- Always prefix titles with tracker labels. Rejected because the settled
  contract makes title rewriting optional and regex-configured per site.

## Risks and implications

Events are local pending records only. Webhook transmission, retries, and
retention are intentionally deferred.

## References

- `dev-logs/m3-implementation-plan.md`
- `docs/plans_and_specs/rainwall-v2-event-schema-spec.html`
- `docs/plans_and_specs/rainwall-v2-productive-relabeling-spec.html`
