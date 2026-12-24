# One look for every page, and a sign-in that explains itself

After the homepage became a conversation (`ui-homepage-v3.md`), Jal asked for
three things: the logo and Home must lead back to the first screen after a
demo question, sign-in must not end in "Failed to fetch", and the other pages
should match the homepage.

## Back to the first screen

A link to the page you are already on does nothing by itself, so the
conversation stayed. The logo and Home (header and phone menu) now end it and
go to the top. The first question also adds one step to the browser's history,
so Back does the same instead of leaving the site.

## "Failed to fetch"

The website was running and the API was not. "Failed to fetch" is the
browser's wording for that.

- `uv run python run_dev.py` starts the database, the API and the website
  together, leaves alone what already runs, and stops with Ctrl+C.
- The sign-in page says when the server isn't answering and which command
  starts it, and the message goes away by itself once it is.
- Somebody already signed in keeps their sign-in while the server is off: the
  page waits and opens when it is back. Before, the sign-in was thrown away.

## The look

| Pages | What changed |
| --- | --- |
| Demo, benchmarks, about, contact | A visitor's question in a blue bubble, then the answer as the heading, as on the homepage. Dark blue ground, gold for figures and buttons, the sunrise at the foot of the page |
| Sign-in | The form on the homepage's sky, beside a real figure boxed on its page |
| Chat | A new chat opens with the homepage's question box; the box glides down when the conversation starts. Same bubbles, marks and gold edge |
| Report, review, usage, messages | The same panels, buttons and type |

The rule from the homepage holds everywhere: blue is what comes in, gold is
what comes out and what you press. The public pages have one look. The
signed-in pages start in it too, and the account menu has a light version.

Colours, corners and shared shapes are tokens and utilities in
`frontend/src/app/globals.css`; the public frame is
`components/layout/PublicPage.tsx`, `Turn.tsx` and `Footer.tsx`.

## After Jal's first look

- A report's "Fields and pages" had no way back. It now has an X at the top
  right that returns to the conversation it was opened from, or to the report
  when nothing has been asked yet; opened from Review or Usage, it returns
  there. The chat keeps its place in the address (`?thread=` or `?report=`),
  so Back and a reload find it too, and the chosen model stays chosen.
- The "Details" line under an answer (model, seconds, cost) is gone. The same
  numbers are on the Usage page.

## Checked

| Check | Result |
| --- | --- |
| Browser checks (`npm run test:e2e`), now with the signed-in pages against a stand-in API in both themes, the ways back to the first screen and to the conversation, and sign-in with the server off and back | 86 of 86 pass |
| Accessibility (axe, WCAG 2.2 AA) and no sideways scrolling | every page, phone and desktop (public pages on tablet too) |
| Page weight | every public page under the 1 MB budget |
| `run_dev.py` on Linux: start, create an account, wrong password, sign in, stop | works |
| `tests/test_api.py`, `tsc`, `eslint`, `lint:tokens`, `next build` | pass |
