# UI redesign, second pass: a product site, not a document

Jal reviewed Phases 2 to 6 on 2026-12-23 and asked for a look that is
client-ready: the public pages "look like a document". This pass keeps the
working parts (evidence marks, boxes, the demo, the checks) and changes how
everything looks, plus the specific changes asked for.

## The look

| Before | Now |
| --- | --- |
| Paper grey and ink, hairlines, almost no colour | Ultramarine (#3B4BDB) for the brand and every action, deep night blue (#0E1630) for the hero and the dark bands, cool mist (#F4F6FB) pages; the yellow highlighter stays the one colour for evidence |
| One typeface everywhere | Bricolage Grotesque for page and section titles, Atkinson Hyperlegible Next for everything else |
| Landing: a page crop and tables | A night hero with the app itself inside it: the question and answer come in, then the highlighter sweeps over the figure on the page; marks switch the page. Then the four kinds of document it reads, three feature rows with real app screenshots, the four steps, a results chart on a night band, trust, and a call to action |
| Inner pages: a title on grey | About and Benchmarks open with a night band (portrait card; the results chart); sign-in has a night panel with real evidence beside the form; contact has a form |

All tokens are in `frontend/src/app/globals.css`; dark mode uses the same
names. New: `brand`, `brand-strong`, `brand-wash`, `on-brand`, the `night`
family, `text-lead`, `text-hero`, `rounded-lg`/`-xl`, `shadow-lift`,
`shadow-window`, `max-w-page`, and a `.night` class for dark bands (it also
turns the focus ring light).

## What was asked for

| Ask | Done |
| --- | --- |
| A top-menu entry that opens the chat | "Chat" in the header (through sign-in when needed) |
| Usage and Review in the account menu at bottom left | Both moved there; Review shows its count in the menu, and a dot on the account button when something waits |
| The logo in the app goes back to the home page | Done; "Home page" is also in the account menu |
| A simpler model picker, price on hover | Names and what each model is good for (from the test results and the price list), like other chat apps; price, cost per answer, test score and context show beside the menu on hover or keyboard focus, and on the row on a phone. The same model through two services is listed once; models this server cannot use wait under "More models". Routing services (Groq, OpenRouter) appear only as "served by" in the details |
| Visitors can message from the contact page | A form (name, email, organisation, topic, message). Messages are kept in the database (migration 009) with a hidden spam-trap field and at most 5 an hour per sender; the site's owner reads them under Messages in the account menu. Email delivery too, once an SMTP server is set |

## Settings to turn on

- `DOCMIND_ADMIN_EMAILS`: the email(s) of the account(s) that see Messages.
- `DOCMIND_CONTACT_TO` and `DOCMIND_SMTP_HOST` (`_PORT`, `_USER`,
  `_PASSWORD`, `_FROM`): to also receive each message by email.

Both are in `.env.example`.

## Also fixed on the way

- Money fields showed "277,725,000 ETB thousands": the value is already
  multiplied out, so the unit now shows its currency only.
- The full-width app pages had no main landmark.
- The favicon was the 53 KB logo; it is now the 32 px app icon, with a
  180 px Apple icon.

## Checked

| Check | Result |
| --- | --- |
| Backend tests | all pass, with `tests/test_contact.py` (8): kept and read by the owner, others refused, spam trap, bad input refused, rate limit |
| Public page checks (`npm run test:e2e`): axe WCAG 2.2 AA at 390, 768 and 1440 px in both themes, open evidence, no sideways scroll | 47 of 47 pass (the first run caught the check-mark green at 4.25:1 on its tint; darkened to #12734F) |
| Page weight, compressed | landing 756 KB, sign-in 477, about 484, contact 462, benchmarks 468, demo 461 (budget 1 MB) |
| `tsc`, `eslint`, `lint:tokens`, `next build` | pass |
| By hand | landing, about, benchmarks, contact, sign-in, demo at 1440 and 390 px, light and dark; the chat, model picker, account menu and fields screen in the app; a test message sent through the form and read back |

## The document tiles (gone since `ui-homepage-v3.md`, which replaced the landing page)

They are drawn in CSS. To use generated illustrations instead, save four
4:3 images as `frontend/public/landing/doc-<kind>.webp` (annual, statement,
scan, amharic) and set `image` on each entry in
`components/landing/DocTypes.tsx`.
