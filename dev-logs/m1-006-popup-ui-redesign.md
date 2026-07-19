# M1-006: Popup UI redesign
2026-Jun-21_15:06

## Context

The initial configuration menu had a UI aesthetic that felt somewhat "AI slopy" with basic/generic styling, muted colors, and standard rounded corners, which didn't convey a premium feel.

## Goal

Redesign the settings popup UI to adopt a clean, stark, intellectual, and highly polished aesthetic inspired by OpenAI's minimalist design language.

## Decision

We chose to implement a pure black and white high-contrast aesthetic with subtle off-white backgrounds for sections. The overall dimensions were constrained (width reduced from 440px to 360px) to force a vertical, more compact structure fitting for an extension popup. Form layouts were changed from grid columns to pure vertical flex stacking.

The review pass further refined the interaction:

- Remove the settings eyebrow and introductory header copy.
- Keep action feedback next to the relevant form, using colored text without a
  banner background.
- Explain distraction and dual-use categories through keyboard-focusable
  information tooltips.
- Replace the native-looking category control with a consistently styled
  select and custom chevron.
- Replace the enabled checkbox with a compact Pause/Resume action so the
  capability remains available without visual checkbox noise.
- Require an inline Cancel/Remove confirmation before deleting a blocked site
  or allowed sub-domain.
- Align category and removal controls to a fixed action column.
- Use "allowed sub-domains" consistently in visible popup language.
- Use neutral example domains in placeholders.
- Apply a narrow, low-contrast scrollbar treatment.

## Alternatives considered

- **Glassmorphism:** Elegant, but can sometimes feel over-stylized or have performance implications on older devices due to backdrop filters.
- **Apple/Stripe styles:** Minimalist and clean but the stark black-and-white OpenAI-inspired styling offered the most focused, distraction-free aesthetic which aligns well with a productivity/site-blocking extension.

## Reasoning

The stark aesthetic communicates focus and clarity—two core values of RainWall. By removing unnecessary borders, shadows, and color clutter, the user's attention is driven directly to the primary actions: adding and managing blocked sites. Stacking the inputs vertically within the narrower layout prevents crowding and improves legibility on smaller screens.

## Risks and implications

The narrower layout might cause longer domain names to truncate or wrap aggressively. The reliance on purely black buttons without hover state color variations (only a slight darkening) might reduce interactive affordance for some users.

Native select option menus remain browser-rendered after opening, even though
the closed control now matches the rest of the interface. The tooltip uses
hover and keyboard focus, but touch-only environments may need a click-based
popover if the popup is ever adapted beyond desktop Chrome.

## Follow-ups

- Monitor how long URLs display in the 360px width layout.
- If the popup feels too narrow with complex settings, we might need to adjust padding or text sizes.
- Revisit click-based help popovers if RainWall later targets touch devices.

## References

- `popup.css` and its vertical layout changes.
