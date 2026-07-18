# M3-002: Make the pause overlay dark by default and deliberate by design
2026-Jul-11_18:35

## Context

The first M3/M4 overlay was functional but visually dense and allowed users to
advance without completing a meaningful reflection.

## Decision

Use a dark indigo/violet backdrop with a solid cream working surface as the
default overlay appearance. Add a popup appearance choice for a light
alternative. Require an 80-character entry note, and require each RAIN step's
essential inputs before advancing. Logging and closing shows one randomized,
encouraging acknowledgement for 2.5 seconds before the tab closes.

## Reasoning

The dark backdrop makes the interruption feel distinct from the host site,
while the cream surface keeps the writing and reflection controls calm and
readable. Completion gates protect the purpose of the flow without leaving the
user unsure about what is required.

## Risks and implications

The five-minute standard breathing practice remains a deliberate gate. Its
advanced controls offer shorter or longer practice lengths for users who need
an adjustment.

## References

- `dev-logs/m3-implementation-plan.md`
- `dev-logs/m4-implementation-plan.md`
- `content/content.js`
