# UI Phase 4: a first run that starts with an answer

A new account no longer meets an empty box. It can upload a report or take
the sample, gets three questions built from the report it chose, and anyone
can see finished answers on the public demo without signing up.

## What changed

| Change | Where |
| --- | --- |
| A sample annual report: four pages of a fictional company (highlights, profit or loss, financial position, segment note), every total adds up and is checked when the PDF is built. 7.8 KB, committed, since it is ours to publish; every page says it is fictional | `evaluation/demo/sample_report.py` -> `frontend/public/demo/sample-annual-report.pdf` |
| The empty chat offers "Upload a report" and "Use a sample report" (the sample goes through the normal upload, read in about 5 s locally) | `components/chat/WelcomeState.tsx`, `sampleReportFile` in `lib/api.ts` |
| Three suggested questions once a report is ready, built without a model from the report's own table rows ("What was revenue in 2025?") and headings, plus "Read the fields" and "See how each page was read" | `src/query/suggest.py`, `GET /documents/{id}/questions`, `components/chat/StarterQuestions.tsx` |
| The public demo at `/demo`: four answers DocMind gave about the sample report, saved with their evidence marks, boxes, cost and how each page was read; the evidence pane works as in the app, from the public PDF; no account, no model call | `app/demo/`, `demo-answers.json` from `evaluation/demo/capture_answers.py` |
| Sign-in: show-password button, plain titles, the password rule only when creating an account, a link to the demo, `?mode=register` opens on Create an account | `app/login/page.tsx` |
| Evidence pane: table evidence shown as a table with the matched cell highlighted (rows that print a matched figure, the whole table on request); the box's number sits outside it, to the right, so it never covers the figure; the page settles on the box after it is drawn at its final width | `chat/EvidenceView.tsx`, `ui/Evidence.tsx`, `pdf/PdfPageViewer.tsx` |
| Evidence marks stay on the line of the figure they follow, with the punctuation after them | `chat/ChatMessage.tsx` |

## The demo's answers

Captured on 2026-12-22 from the local API with gpt-4o-mini, four questions,
$0.0018 in all. All four are right against the report: revenue ETB 412,650
thousand, up 17.2%; profit for the year ETB 42,430 thousand against 30,373,
up 39.7%; cash ETB 36,845 thousand; printing services grew fastest, 23.9%.
To refresh them (for example after changing the sample or the model), run
`capture_answers.py` against a running API with an account's email and
password in `DOCMIND_DEMO_EMAIL` and `DOCMIND_DEMO_PASSWORD`.

To show a real report instead, replace the PDF in `frontend/public/demo/`
with one you have the right to publish, set the questions in
`capture_answers.py`, and capture again.

## Checked

| Check | Result |
| --- | --- |
| Backend tests | all pass (`uv run pytest`), including `tests/test_suggest.py` (6) and the owner-only check on `/documents/{id}/questions` |
| New account, "Use a sample report" | read in 5 s; questions offered: revenue, profit for the year, then (after re-ranking) total assets; asking the first gave ETB 412,650 thousand with its marks |
| `/demo` at 1440 and 390 px | docked pane and full-screen sheet; the page-2 table cell and its row label boxed, number beside the box; no sideways scroll at 390 px |
| `npx tsc --noEmit`, `npx eslint src`, `npm run lint:tokens`, `npm run build` | pass |
