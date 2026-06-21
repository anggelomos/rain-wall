# Development Logs

Development logs preserve meaningful decisions and their reasoning. They are not commit summaries, Git diff descriptions, or chronological work diaries.

## Milestone Implementation Plans

Store each milestone's reviewed implementation plan in this directory using:

```text
m{n}-implementation-plan.md
```

For example:

```text
m1-implementation-plan.md
```

Implementation plans define intended scope, sequencing, testing, and acceptance
criteria. Update the plan when development materially changes those agreements.
Plans are separate from numbered decision logs and do not consume a decision
identifier.

## When to Write a Log

Write a separate log when a decision:

- Had reasonable alternatives.
- Defines behavior, data, architecture, or boundaries.
- Resolves an ambiguity in a plan or spec.
- Accepts a tradeoff, risk, or limitation.
- Would help someone debug or modify the code later.

A commit should normally include at least one log and may include several. A purely mechanical commit may omit logs when it introduces or revises no meaningful decision.

Before each commit, review the change with the user and finalize the required logs.

## Naming

Milestone decisions use an ordered identifier:

```text
m1-001-{title}.md
```

Other decisions use a category without a sequence number:

```text
{category}-{title}.md
```

Examples:

```text
m1-001-settings-storage-boundaries.md
fix-registration-recovery-behavior.md
docs-development-log-policy.md
```

Use lowercase kebab-case and a concise, descriptive title.

## Template

```markdown
# M1-001: Decision title
{YYYY-MMM-DD_HH:MM}

## Context

What required a decision.

## Goal

What was the problem or goal.

## Decision

What was chosen.

## Alternatives considered

Other viable approaches and why they were rejected or postponed.

## Reasoning

Why it was chosen, including relevant alternatives and tradeoffs.

## Risks and implications

Known gaps, limitations, risks, assumptions, or behavior that remains uncertain.

## Follow-ups

Work deliberately left for a later change.

## References

Relevant plans, specs, issues, or files.
```
