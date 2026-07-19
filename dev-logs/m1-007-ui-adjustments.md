# M1-007: UI adjustments and cleanup
2026-Jun-21_16:31

## Context

After implementing the OpenAI-inspired high-contrast aesthetic, the user requested several specific UI improvements based on a visual review, documented in `UI_improvements_notes.md`.

## Goal

Refine the popup interface to better align with the minimalist design language, improve element alignment, and reduce visual clutter.

## Decision

The following adjustments were made:
1. Removed the "pause" button and the site status label from the site cards, as the product logic dictates a site is strictly blocked or unblocked.
2. Aligned the "Remove" button with the bottom edge of the category selector input.
3. Removed the "Productive tracker label" form entirely, keeping only the "Advanced configuration" (title replacement) section.
4. Increased the padding and gap inside the site cards (`.site-card-main`) to provide more whitespace and prevent elements from feeling cramped ("apiñuzcado").
5. Customized the default HTML `<select>` element to remove standard browser styling and added a custom minimalist SVG dropdown arrow to match the flat, high-contrast theme.

## Alternatives considered

- For the "pause" functionality, we could have used a toggle switch instead of removing it, but the user explicitly clarified the product rule: no pausing allowed.
- For the `<select>` dropdown, we could have built a custom dropdown component with `<div>` elements, but styling the native `<select>` with `appearance: none` is much more accessible and requires less JavaScript.

## Reasoning

These changes directly address the user's feedback, removing contradictory UI elements (pause button, tracker label form) and applying necessary polish (alignment, spacing, and native element styling) to achieve the final minimalist aesthetic.

## Risks and implications

By removing the "pause" button, users must rely entirely on adding or removing the site to toggle blocking state, which alters the assumed workflow but simplifies the conceptual model. Removing the tracker label form implies that this feature is either deprecated or moved elsewhere.

## Follow-ups

None.

## References

- `popup.js`
- `popup.css`
- `UI_improvements_notes.md`
