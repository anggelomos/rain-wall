# Development Log Policy
2026-Jun-21_11:20

## Context

Git records what changed, but not the alternatives, tradeoffs, and reasoning behind implementation choices.

## Goal

Preserve useful decision context without duplicating commit history.

## Decision

Keep concise Markdown decision logs in `dev-logs/`. Each commit should normally include at least one log and may include multiple logs for independent decisions. Purely mechanical commits may omit them.

Before committing, review the change with the user and finalize the required logs.
For implementation slices, the review handoff also summarizes what was
implemented and lists the automated and manual deliverables the user can verify.

## Alternatives considered

- Keep one log per commit. Rejected because a commit may contain several independent decisions.
- Log every change. Rejected because mechanical changes rarely provide useful decision context.
- Rely only on commit messages. Rejected because they are too brief for alternatives and tradeoffs.

## Reasoning

Organizing logs around meaningful decisions preserves useful context without duplicating commit messages or diffs. Milestone logs use ordered names such as `m1-001-{title}.md`; category logs use unnumbered names such as `fix-{title}.md`.

## Risks and implications

What qualifies as meaningful still requires judgment, and the process adds documentation work before commits.

## Follow-ups

Keep logs concise and refine the guidance if repeated edge cases emerge.

## References

- `AGENTS.md`
- `dev-logs/README.md`
