# UI Phase 6: checks that keep the public pages accessible and light

Every push now builds the site and checks the six public pages in a real
browser: accessibility against WCAG 2.2 A and AA, no sideways scrolling,
and a page-weight budget. Screenshots of every page at every width and in
both themes are uploaded with each run for a person to look at.

## What runs

| Check | Pages | Passes when |
| --- | --- | --- |
| axe (`@axe-core/playwright`, tags wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa) | landing, sign-in, about, contact, benchmarks, demo, at 390, 768 and 1440 px, light and dark (36 runs) | no rule is broken |
| The same with the evidence for mark 2 open on the demo | 390 px (full-screen sheet) and 1440 px (docked pane), both themes | no rule is broken, with the PDF page and its box drawn |
| Sideways scroll | all 36 | the page is no wider than the window |
| Landing marks | 1440 px | choosing mark 2 shows page 2 and presses the mark |
| Page weight | all six at 1440 px, as served by `next start` (compressed) | under 1 MB in all, no image over 300 KB |

Files: `frontend/playwright.config.ts`, `frontend/e2e/`. CI job: "Public
pages (accessibility, screenshots, weight)" in `.github/workflows/ci.yml`;
the screenshots and the HTML report are the `public-pages` artifact, kept
14 days. Screenshots are not compared with saved ones: a pixel baseline
fails on every intended change and on font rendering differences between
machines.

The weight test stands in for a Lighthouse run, which needs Chrome flags,
a throttling profile and its own budget file to be useful in CI.

To run locally:

```
cd frontend
npm run build
npm run test:e2e
```

With `PW_CHANNEL=chrome` (or `msedge`) it uses an installed browser instead
of downloading Playwright's Chromium.

## What the first run found, and the fixes

| Finding | Where | Fix |
| --- | --- | --- |
| target-size at 768 px: the theme button sat on top of "Contact" | header | the page links move into the menu below 1024 px; each link is now 40 px tall |
| scrollable-region-focusable: tables that scroll sideways on a phone could not be reached by keyboard | Benchmarks | the three table frames are focusable regions named by their heading |
| The same for the page in the evidence pane | evidence pane | the page frame is a focusable region named "Page n" |
| label-content-name-mismatch: the evidence chips under an answer were named differently from what they show | demo, chat | the chip's name is now its visible words, with a few hidden words in between ("Evidence 1: sample-annual-report.pdf, page 1, figures checked, the cited cell") |

## Page weight (first visit, compressed)

| Page | Weight |
| --- | --- |
| Landing | 522 KB in 58 files |
| About | 501 KB |
| Benchmarks | 484 KB |
| Sign-in, Contact, Demo | 478 KB each |

The heaviest single files are a 70 KB script chunk and the 53 KB logo used
as the browser icon; no image comes close to 300 KB.

## Not covered

- A screen reader pass with NVDA (or VoiceOver) still needs a person:
  automated rules catch only part of what goes wrong, and nothing of how a
  page sounds when read in order.
- The signed-in pages (chat, documents, review, usage) need the API and a
  database, so they are not in this job yet. They share the components
  checked here (marks, chips, evidence pane, header), and their states were
  checked by hand in Phases 2 to 4.
