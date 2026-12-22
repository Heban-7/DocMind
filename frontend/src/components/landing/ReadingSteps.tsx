import demo from "@/app/demo/demo-answers.json";

const page2 = demo.pages.find((p) => p.page === 2);
const confidence = page2 ? `${Math.round(page2.confidence * 100)}%` : "—";

/**
 * How a report becomes checked answers, in four steps. Each step ends with a
 * line from the sample report showing what the step leaves behind.
 */
const STEPS = [
  {
    title: "Read every page",
    text: "Each page is read the cheapest way that works: its text layer, a layout model for tables, OCR for scans, and a vision model only for the pages the others miss. Every page is logged with how it was read and how sure the reader was.",
    receipt: `Page 2: read by the layout model, ${confidence} confident`,
  },
  {
    title: "Keep each figure with its place",
    text: "Table cells become typed facts with their value, sign, scale, period and the box around the cell. Running text becomes passages that keep their headings.",
    receipt: "Revenue, 2025: 412,650, ETB thousands, page 2, cell box kept",
  },
  {
    title: "Answer from numbered evidence",
    text: "A question gathers the facts and passages that fit it, and one model call writes the answer from them, citing each by number. Totals and changes are worked out by the database, not guessed.",
    receipt: "Revenue in 2025 was ETB 412,650 thousand [1]",
  },
  {
    title: "Check every number",
    text: "Each number in the answer is looked for in the evidence it cites. A sentence whose figure is not there is removed; a figure that is there is boxed on the page that prints it.",
    receipt: "ETB 412,650 thousand: matched on page 1",
  },
];

export default function ReadingSteps({ headingId }: { headingId: string }) {
  return (
    <ol aria-labelledby={headingId} className="grid gap-6 md:grid-cols-2">
      {STEPS.map((s, i) => (
        <li key={s.title} className="flex gap-4">
          <span
            aria-hidden="true"
            className="mt-0.5 flex h-7 min-w-7 items-center justify-center rounded-sm border border-highlight-line/60 bg-highlight-wash text-small font-bold text-ink"
          >
            {i + 1}
          </span>
          <div className="min-w-0">
            <h3 className="text-title font-bold text-ink">
              <span className="sr-only">Step {i + 1}: </span>
              {s.title}
            </h3>
            <p className="mt-1 text-body text-graphite">{s.text}</p>
            <p className="mt-3 rounded-sm border border-rule bg-well px-3 py-2 font-mono text-small text-ink">{s.receipt}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
