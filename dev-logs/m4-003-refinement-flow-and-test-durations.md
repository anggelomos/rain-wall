# Refined RAIN flow and temporary test durations

## Decision

Restore a separate decision after the Nurture step. The person first decides
whether to log and close or proceed with distraction; only the affirmative
path reveals the distraction duration selector.

The productive and distraction selectors include an explicit 20-second test
choice alongside their five-minute slider increments. The session manager
accepts this short fractional-minute value so test sessions expire for real.

## Why

The intermediate decision preserves the intended pause after choosing an
alternative. The temporary test duration makes timer behavior quick to verify
without changing the normal five-minute session choices.

Short test sessions do not schedule the standard five-minute warning alarm,
because their warning timestamp is already at session start. They still retain
their normal expiry alarm and expiry behavior.
