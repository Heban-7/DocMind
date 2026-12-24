# UI Phase 0: fix what was broken

Before this change the web app's dark mode never reached most of its colours,
the chat could not be used on a phone, a new account's first question answered
"Not found in the document" before any upload, and a reopened chat lost its
citations. The audit that found these is the "DocMind UI/UX audit and redesign
plan" (18 December 2026); this is its Phase 0. The look is unchanged on purpose:
the new design system is Phase 1.

## Before and after

Measured in Chromium on the dev server, with the same contrast script both times
(WCAG 2.2 contrast of every visible text element against its real background;
an avatar initial on a gradient is left out because the script cannot read
gradients). "Clipped" counts elements cut off at the right edge of the screen.

| Measure | Before (6372d80) | After |
| --- | --- | --- |
| Chat with an answer, light: text below contrast | 11 (worst 2.41:1) | 0 |
| Chat with an answer, dark: text below contrast | 15 (worst 1.13:1) | 0 |
| Landing, light / dark: text below contrast | 3 / not measurable (dark background came only from WebGL) | 0 / 0 |
| Login, dark: text below contrast | not measured | 0 |
| Chat at 390 px: page width | about 640 px, answers clipped | 390 px, nothing clipped |
| Chat at 320 px: page width | not usable | 320 px, nothing clipped |
| Chat on a phone: history, documents, upload, sign-out | none (sidebar hidden, no menu) | in a drawer behind a menu button |
| Landing navbar at 390 px | no menu, buttons wrapped, theme icon over the wordmark | menu button and drawer |
| Icons read aloud as words ("add New Chat", "auto_awesome") | 51 of 70 icon spans | 0 |
| Login inputs named by their labels | no (named by placeholders) | yes |
| `focus-visible` and reduced-motion rules | 0 and 0 | 1 ring for every control; motion off under reduced motion |
| Hero carousel | moved every 5 s, no pause | moves only when asked |
| Reopened chat shows citations, model and cost | no | yes (turns answered after this change) |
| First question with no document | "Not found in the document" (server call) | says to upload a PDF first (no server call, no cost) |

## What changed

- **Dark mode.** `globals.css` declared the colour tokens with `@theme inline`,
  which writes the light values into every utility, so the `.dark` overrides
  never applied. Plain `@theme` makes utilities read the variables. On the dark
  theme the primary colour is light, so text on primary fills now uses
  `text-on-primary` (dark ink in dark mode) instead of white.
- **Contrast.** Secondary text moved from slate-400 or 50% opacity to slate-600
  (light) and slate-400 (dark); step ticks, badges and the answer footer follow.
- **Phone layout.** The chat column has `min-w-0`, the header collapses to a menu
  button, icon-only mode toggles (their words stay for screen readers) and the
  account button; the sidebar opens as a drawer. The composer sits in the page
  column instead of floating over it, so it no longer covers the last citations.
  The public navbar has a menu drawer. `Modal` gained a drawer variant and now
  renders on `document.body`, because the glass headers' backdrop filter clipped
  fixed overlays inside them.
- **Accessibility.** Decorative icons are hidden from screen readers; login labels
  are tied to their inputs, with the password rule described and errors
  announced; one 2 px focus ring for every control; reduced motion stops
  animations and the WebGL loop (which also no longer reallocates its canvas
  every frame); the sidebar upload is a real button and says why a non-PDF is
  refused; upload progress and finished answers are announced; the account menus
  open on click and close on Escape; carousel dots are 24 px targets; the chat
  page has its own `h1`.
- **First run.** With no documents the chat asks for an upload instead of offering
  sample questions; with documents it offers them by name. A question asked
  before any upload is answered in the browser.
- **Dead ends.** "View Architecture" opens the pipeline section of About; the
  footer's `#` links became Benchmarks, About and the GitHub source.
- **Citations kept.** Migration `007_chat_answers.sql` stores each answer's
  citations, status and cost with its thread (tenant-isolated like every table).
  `/history` attaches them to the matching answer by a hash of its text, so turns
  saved before this change simply show none. Test:
  `tests/test_api_security.py::test_reopened_chat_keeps_its_citations_and_cost`.

## Not in this phase

Fonts (Geist and Inter are still not loaded), the new palette and type, one app
shell, numbered evidence marks and the landing page rebuild are Phases 1 to 5 of
the plan. Automated axe checks in CI are Phase 6; this phase was checked with the
contrast script, keyboard walks and the accessibility tree.
