# Commit Conventions
2026-Jun-21_11:20

## Context

The repository needed consistent guidance for naming and scoping commits as implementation begins.

## Goal

Make commit history consistent and easy to scan.

## Decision

Use small, focused commits with imperative titles in the form `<type>: <summary>` or `<type>(<scope>): <summary>`. Supported types are `feat`, `fix`, `docs`, `refactor`, `test`, and `chore`.

## Alternatives considered

- Keep the existing informal convention. Rejected because it did not give contributors enough guidance.
- Require scopes on every commit. Rejected because some changes do not have a useful scope.

## Reasoning

A small shared vocabulary makes history easier to scan while optional scopes identify the affected area without forcing unnecessary detail.

## Risks and implications

The convention relies on contributor review rather than automated enforcement.

## Follow-ups

Split unrelated work into separate commits. Add automation only if inconsistency becomes a problem.

## References

- `AGENTS.md`
