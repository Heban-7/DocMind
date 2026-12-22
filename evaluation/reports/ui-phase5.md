# UI Phase 5: a public site built on the product itself

The landing page, About and Benchmarks now show DocMind's own output: a
real answer with its evidence boxed on the page, the four steps a report
goes through with what each left behind, and the scores from
`benchmarks.json`. The carousel and the nine AI-made illustrations are gone.

## What changed

| Change | Where |
| --- | --- |
| Landing hero: the first saved demo answer beside a crop of the page its mark points at, with the box drawn where the app draws it. Choosing mark 1, 2 or 3 shows that mark's page, box and "matched on this page" line | `app/page.tsx`, `components/landing/SampleAnswer.tsx`, `app/landing-figure.json` |
| The page crops: 1120 px WebP renders of pages 1 and 2 of the sample report (53 KB and 35 KB), with each box stored in percent of its crop so it stays on the figure at any width | `evaluation/demo/page_crops.py` -> `public/landing/` |
| "How a report is read": four steps (read every page, keep each figure with its place, answer from numbered evidence, check every number), each with a line from the sample report showing what the step left behind; shared with About | `components/landing/ReadingSteps.tsx` |
| "How well it works": the first version against the current one on six measures from `benchmarks.json`, cost included even though it went up, with a link to every milestone | `app/page.tsx` |
| GitHub: a plain section and footer link with the GitHub mark | `app/page.tsx`, `components/layout/Footer.tsx` |
| Removed: the hero carousel and its remote image, the eight capability illustrations, the "Key Advantages" cards, and five unused starter SVGs. About 18 MB less in `public/` | `public/` |
| About: the portrait served from the site (9 KB WebP instead of a 340 KB remote image), Email, LinkedIn and GitHub as labelled links with their own marks, plain copy (why it exists, how a report is read, what it is built with) | `app/about/page.tsx`, `public/about/`, `components/ui/BrandIcon.tsx` |
| Benchmarks: a column chart of questions answered right by milestone (only the first and last labelled, every column on hover, the table holds every number), plus model calls and tokens sent and written per question | `components/charts/MilestoneBars.tsx`, `app/benchmarks/page.tsx`, `evaluation/export_benchmarks.py` |
| Social preview: a 1200x630 screenshot of the demo with evidence 2 open (99 KB JPEG), with alt text, for Open Graph and X | `app/opengraph-image.jpg`, `app/twitter-image.jpg` |
| Smaller fixes: a pressed state for evidence marks (dark text on yellow in both themes), "Sign in" in sentence case, the footer at the same width as the pages, Demo and Contact in the footer | `ui/Evidence.tsx`, `layout/Navbar.tsx`, `layout/Footer.tsx` |

## For the deploy (M10)

Set `NEXT_PUBLIC_SITE_URL` to the site's address so the preview image link
is absolute. Unset, Next.js uses the Vercel deployment address, or
localhost in a local build (the build prints a warning saying so).

## Checked

| Check | Result |
| --- | --- |
| Landing at 1440 and 390 px, light and dark | marks switch the crop and box; no sideways scroll at 390 px (380 px wide content) |
| About at 1280 px, Benchmarks chart and hover at 1280 px, dark Benchmarks | as intended |
| Box positions against the PDF | drawn on the crops from the stored percentages: on the 412,650 cell, the 351,980 cell and its row label, and the chair's paragraph |
| `npx tsc --noEmit`, `npx eslint src`, `npm run lint:tokens`, `npm run build` | pass |
| `benchmarks.json` re-exported | only the token and call fields added; every other number unchanged |
