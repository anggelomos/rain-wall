# M1-002: Centralize domain normalization and matching
2026-Jun-21_13:50

## Context

The popup, settings repair, and background registration logic all need the same
interpretation of user-entered URLs and stored domains. Divergent copies would
create inconsistent blocking and validation behavior.

## Goal

Define one small, deterministic, browser-ready domain contract that can be
tested without Chrome APIs.

## Decision

Create one pure ES module for:

- Normalizing full HTTP(S) URLs and plain domains to lowercase hostnames.
- Removing exactly one leading `www.` prefix.
- Rejecting malformed, spaced, non-HTTP(S), and single-label inputs.
- Testing exact-or-descendant domain coverage.
- Matching enabled blocked rules after exact allowed-host exceptions.
- Classifying blocked-site and allowed-host additions before settings mutation.

Blocked-site addition classification distinguishes:

- `invalid`
- `duplicate`
- `covered`
- `replace-covered`
- `add`

Adding a wider rule reports every narrower stored domain it replaces.
Rejecting a narrower rule reports the existing wider `coveringDomain`, allowing
the popup to name the rule that already blocks it without recomputing coverage.

## Alternatives considered

- Duplicate normalization in the popup and background. Rejected because small
  differences would make stored settings and runtime matching disagree.
- Use substring matching. Rejected because it would incorrectly match hosts
  such as `notyoutube.com`.
- Add public-suffix parsing. Rejected because the registered user rule is the
  v2 source of truth and the product specification explicitly excludes it.
- Remove every leading `www.` segment. Rejected because normalization removes
  one conventional prefix without rewriting a legitimate deeper hostname.

## Reasoning

The module has no Chrome or DOM dependencies, so Node's built-in test runner can
verify the same logic imported by browser module contexts. Separating
classification from mutation lets later settings and popup code decide how to
present or apply each result without reimplementing domain semantics.

## Risks and implications

- The helper accepts only HTTP(S) inputs and conventional dotted hostnames.
- It does not infer registrable domains or relationships between public
  suffixes.
- Allowed hosts are exact exceptions; their descendants remain blockable.
- Callers must store normalized domains before using coverage checks directly.

## Follow-ups

- Use this module while canonicalizing stored settings.
- Apply classification results in the popup state-transition model.
- Convert normalized domains to Chrome match patterns in the registration
  slice.

## References

- `docs/plans_and_specs/rainwall-v2-domain-matching-spec.html`
- `dev-logs/m1-implementation-plan.md`
