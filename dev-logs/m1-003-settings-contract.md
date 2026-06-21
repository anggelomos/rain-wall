# M1-003: Canonicalize synced settings at the storage boundary
2026-Jun-21_14:03

## Context

Popup actions, registration reconciliation, and later background behavior need
one dependable settings shape. Synced data may be missing, malformed, duplicated,
or left over from an interrupted edit.

## Goal

Keep feature code focused on valid settings while repairing recoverable sync
data without resetting unrelated user configuration.

## Decision

Define one pure canonical settings function with these defaults:

```js
{
  blockedSites: [],
  allowedHosts: [],
  webhookUrl: "",
  timerPosition: "top-right"
}
```

Canonicalization:

- Normalizes and deduplicates blocked domains and allowed hosts.
- Drops entries without a valid domain.
- Defaults invalid category and enabled fields instead of dropping a valid
  blocked domain.
- Removes narrower blocked rules when a wider rule covers them.
- Keeps the wider rule at the first covered rule's list position.
- Keeps dual-use rules explicit with a tracker label and
  `titleReplacement: null` when replacement is disabled or invalid.
- Removes tracker and title-replacement fields from distraction rules.
- Discards unknown fields from the returned canonical settings object.

The storage adapter:

- Reads and writes only the defined sync settings keys.
- Persists repaired known fields when a read finds non-canonical data.
- Leaves unrelated sync keys untouched.
- Writes a complete canonical settings object for every explicit save.
- Serializes reads, saves, and read-modify-write updates through one queue.

## Alternatives considered

- Reset all settings when any field is invalid. Rejected because one malformed
  value should not erase otherwise valid user configuration.
- Preserve duplicate or overlapping rules. Rejected because ordering would then
  affect popup editing and registration output.
- Let each caller repair settings independently. Rejected because popup and
  background behavior could diverge.
- Treat `chrome.storage.sync.set()` as full storage replacement. Rejected
  because it merges keys and should not delete unrelated future data.

## Reasoning

Pure canonicalization is testable without Chrome and gives every extension
context the same input contract. Repairing at the storage boundary means later
logic can operate on valid data without repeating defensive checks. Serialized
updates prevent two rapid popup actions from reading the same stale snapshot and
overwriting one another.

## Risks and implications

- M1 has no schema version; future incompatible shapes may require explicit
  migration.
- Invalid title replacement is disabled rather than causing its entire site
  rule to be dropped.
- Duplicate rules keep the first canonical rule encountered unless a later
  wider domain replaces it.
- Unknown top-level storage keys remain stored even though they are absent from
  the returned settings object.

## Follow-ups

- Use the storage adapter in registration reconciliation.
- Build popup mutations on canonical settings and serialized updates.
- Add schema versioning only when a future incompatible migration requires it.

## References

- `docs/plans_and_specs/rainwall-v2-plan.html`
- `docs/plans_and_specs/rainwall-v2-domain-matching-spec.html`
- `docs/plans_and_specs/rainwall-v2-productive-relabeling-spec.html`
- `dev-logs/m1-implementation-plan.md`

