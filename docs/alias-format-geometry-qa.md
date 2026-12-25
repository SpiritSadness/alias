# Alias format selector stability

Base: 1.7 tree `51090d86ae75904d99fd4cc10322e1b595d6c36d`. The old participants card used its roster-dependent intrinsic height and attached to the bottom, so switching from Teams to Pairs moved the selector; it also scrolled away with a long list. On a 393×873 viewport with two/three shared participants, the format bar moved from y=139.15625 to y=261.09375 CSS px and back (121.9375 px). On the 320×568 viewport the old scrollable format moved by up to 31 px after list scrolling.

This change gives the Participants step a bounded, format-independent single parchment frame. The section title and format control are above the scroll region, with the original bottom tabs and actions unchanged. Only the roster and its dependent tools scroll; an explicit change of format resets that region, not the whole screen. In a short keyboard viewport the duplicate header title is hidden (all interactive header controls remain reachable), and compact geometry stays applied during repaint. The existing very-short-screen fallback still permits the full card to scroll if the visible height cannot fit the pinned rows and an input. Game logic, content, identifiers, labels and transitions unchanged.

## Verification

`npm run test:alias-format`: 16 combinations (320×568 and 393×873, 100% and 200% root text, shared rosters with 2/3/4/10 seats, blank and duplicate names). Seven format selections per combination, both directions, plus scroll-down and return. Measured maximum x/y/width/height difference across the card, format bar and all three buttons, bottom navigation and Start button: 0 CSS px. For normal zoom and 10 seats, a visual-only keyboard resize to 415/460 px shows the focused player, retains text after format selection and preserves rail geometry at constant keyboard height. Manual blank/duplicate-name edits and opening another setup tab are also tested. `npm run test:alias-unified` (four cases, includes 700×350 landscape, 200%, categories and game start) and `npm run test:viewport` (three cases, safe insets and reachable controls) passed.

This is browser geometry; physical Android screen/keyboard behaviour is not verified by it.
