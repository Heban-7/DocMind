# The homepage as a conversation

Jal did not like the second homepage and asked for research and five
interactive designs to choose from, and picked "Open conversation", in dark
blue and gold, with the 3D refinery from another design added below the first
screen. This replaces the landing page of `ui-redesign-v2.md`; the other pages
followed in `ui-one-look-v4.md`.

## What a visitor sees

| Part | What it does |
| --- | --- |
| First screen | A question box that types four saved questions. Asking one turns the screen into the chat: the answer is written word by word, the report slides in, and a line runs from each number to the cell that prints it. The answers are the demo's own (`app/demo/demo-answers.json`). A question none of them fits says so and offers an account |
| The refinery | Rises as the first screen scrolls away: loose blue pages go into a ring and come out in rows with their figures marked in gold. The scroll moves the camera through four captions, and "Feed it a page" throws one in |
| Four questions with answers | What happens while I wait, what can I give you to read, how often are you right, where do my files go. The scores come from `lib/benchmarks.json`, the timing from the saved answer |

Colour rule: blue is what comes in (questions, loose pages), gold is what comes
out (figures, answers) and what you can press. The page looks the same in both
themes, so the theme switch is not shown on it.

## Where it is

`app/page.tsx` and `components/landing/`: `Opening.tsx` (first screen and
chat), `Refinery.tsx` and `refinery-scene.ts` (captions and the three.js
scene), `Landing.module.css` (the look), the `.dawn` tokens in `globals.css`.

## Kept in mind

- The 3D code loads after the page has, and a slow computer gets fewer pixels
  rather than fewer frames.
- Without WebGL the page keeps its colours and captions. With reduced motion
  nothing moves by itself; the scene only follows the scroll.
- Counting numbers have a fixed cell per digit, swapped texts share one place,
  and a mouse that rests while the page scrolls does not set anything off, so
  nothing shakes.

## Checked

| Check | Result |
| --- | --- |
| Public page checks (`npm run test:e2e`), with new ones for the conversation, the refinery, an unknown question and the results staying still | 52 of 52 pass |
| Homepage weight, compressed | 848 KB (budget 1 MB) |
| `tsc`, `eslint`, `lint:tokens`, `next build` | pass |
