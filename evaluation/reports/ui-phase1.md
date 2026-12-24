# UI Phase 1: the "Show the receipts" design system

The web app now has one design system: paper-and-ink colours with a single
highlighter for evidence, three typefaces that load properly, SVG icons and a
set of shared components. Every screen uses it, in both themes, and CI rejects
class names outside it. Commits 566b16d (system and restyle) and this one
(checks and fixes after walking the signed-in screens).

## What it is

| Part | Where | Notes |
| --- | --- | --- |
| Colour tokens | `frontend/src/app/globals.css` | paper, sheet, well, ink, graphite, line, rule; highlight (evidence only); tick (matched); query (failed check, error). `.light` and `.dark` scopes; `.document-page` keeps evidence colours light on a white PDF page in both themes |
| Type | `app/layout.tsx` (next/font, self-hosted) | Atkinson Hyperlegible Next for the interface and answers, Source Serif 4 for words quoted from a document, Noto Sans Ethiopic for Amharic. Six sizes: caption 12, small 14, body 16, title 20, heading 28, display 40 px |
| Shape | `globals.css` | radii 4 and 8 px (full only for avatars and toggles); one shadow, for dialogs and menus |
| Icons | `components/ui/Icon.tsx` | lucide-react 1.87.0, tree-shaken SVGs; the Material Symbols font (and its flash of icon names) is gone |
| Components | `components/ui/` | Button, ButtonLink, IconButton, SegmentedControl, Toggle, StatusTag, Panel, Table, EmptyState, Skeleton, Toast, Menu, Modal (dialog and drawer), EvidenceMark, EvidenceBox |
| Specimen | `/design` (development only) | every token and component, light and dark side by side |
| Check | `npm run lint:tokens` (`frontend/scripts/check-tokens.mjs`), in CI | rejects Tailwind palette colours, hex or pixel values in brackets, retired template tokens, sizes and radii off the scale, tracked capitals |

## Measured

| Measure | Result |
| --- | --- |
| Atkinson Hyperlegible Next has tabular figures | yes: with `tabular-nums`, "1111" and "0000" are the same width (101.1 px at 40 px), 65.1 vs 103.7 px without |
| Specimen, both themes: text below WCAG contrast | 0 of 211 elements |
| Chat with an answer, dark, 1440 px: text below contrast | 0 of 45 |
| Landing, dark, 1440 px: text below contrast | 0 of 43 |
| Class names outside the tokens | 0 (`npm run lint:tokens`) |
| `npm run build`, `npm run lint` | pass |

## Fixed while walking the signed-in screens

- The citation dialog on a phone gave the evidence panel nearly all the height
  and squeezed the page to a strip; the page now keeps the height and the
  evidence scrolls in a strip below it.
- The usage chart drew a single day as one bar across the whole panel; bars are
  now at most 40 px wide.
- Review for an account with nothing to check now says where values come from
  and what to do, instead of implying work was done.
- Native scrollbars are thin and in the rule colour.

## Removed

The Stitch template styles (glass cards and navs, bento grid, floating hero,
hover scaling, gradients and glow), the WebGL background and its animation
loop, the Material 3 token names and the unloaded Geist and Inter references.

## Left for later phases

The landing page still shows the AI illustrations and the old copy (Phase 5);
navigation is still split between the chat sidebar and the top bar of the other
pages (Phase 2); answers still cite "[Page 16]" in the text rather than with
numbered evidence marks (Phase 3, which needs the API to return a marker per
cited figure).
