# Separate sensation and location selections

## Decision

Store the Recognize step's felt quality and physical location separately as
`reflection.bodySensation` and `reflection.bodyLocation`.

The UI first asks the user to choose one or more sensations, then asks “Where
do you feel it?” in a short animated sub-step. Both selections are required to
continue. A specific emotion remains optional after choosing a base emotion.

## Why

A sensation such as tightness or warmth describes a different dimension from a
location such as the chest or jaw. Keeping them separate preserves that meaning
for later reflection and avoids overloading the existing `bodySensation` field
with body-part keys.

## Follow-up refinement

The picker now asks for exactly one sensation and immediately transitions to
the location choices. Locations remain multi-select. Specific emotions are
shown directly below the selected base emotion, while the two body sub-steps
retain the only animated transition.
