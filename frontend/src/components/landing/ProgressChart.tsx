import data from "@/lib/benchmarks.json";

type Milestone = (typeof data.milestones)[number] & Record<string, unknown>;

/**
 * Questions answered right, milestone by milestone: one
 * gold line and its wash, a dot per milestone, the first and the last labelled.
 * Drawn in SVG with the dots and words in HTML, so they stay round and
 * readable at any width.
 */
export default function ProgressChart() {
  const points = (data.milestones as Milestone[])
    .filter((m) => typeof m.correct_pct === "number")
    .map((m) => ({ milestone: m.milestone, change: m.change, value: m.correct_pct as number }));
  const n = points.length;
  const x = (i: number) => (n === 1 ? 50 : (i / (n - 1)) * 100);
  const line = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(i)},${100 - p.value}`).join(" ");
  const area = `${line} L100,100 L0,100 Z`;
  const last = points[n - 1];

  return (
    <figure data-edge className="panel rounded-xl p-6 sm:p-8">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-display text-title font-semibold text-ink">Questions answered right</span>
        <span className="text-small text-graphite">of {data.golden_set.questions}, by milestone</span>
      </figcaption>
      <div className="relative mt-8 h-52 sm:h-64">
        {/* the scale */}
        {[0, 25, 50, 75, 100].map((t) => (
          <span key={t} aria-hidden="true" className="absolute right-3 left-10 border-t border-line/40" style={{ bottom: `${t}%` }}>
            <span className="absolute right-full -top-2.5 mr-2 text-caption text-graphite tabular-nums">{t}%</span>
          </span>
        ))}
        <div className="absolute inset-y-0 right-3 left-10">
          <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
            <path d={area} className="fill-action/15" />
            <path d={line} className="fill-none stroke-action" strokeWidth={2.5} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
          </svg>
          <ol className="absolute inset-0">
            {points.map((p, i) => (
              <li
                key={p.milestone}
                className="group absolute -translate-x-1/2 translate-y-1/2"
                style={{ left: `${x(i)}%`, bottom: `${p.value}%` }}
                title={`${p.milestone}: ${p.value}% right. ${p.change}`}
              >
                <span className="sr-only">
                  {p.milestone}: {p.value}% right, {p.change}.
                </span>
                <span
                  aria-hidden="true"
                  className={`block rounded-full ring-4 ring-sheet ${i === n - 1 ? "h-5 w-5 bg-action" : "h-3 w-3 bg-action"}`}
                />
                {(i === 0 || i === n - 1) && (
                  <span
                    aria-hidden="true"
                    className={`absolute bottom-full mb-2 font-display text-title font-semibold whitespace-nowrap text-ink ${i === n - 1 ? "right-0" : "left-0"}`}
                  >
                    {p.value}%
                  </span>
                )}
              </li>
            ))}
          </ol>
        </div>
      </div>
      <div aria-hidden="true" className="relative mt-3 mr-3 ml-10 h-5">
        {points.map((p, i) => (
          <span key={p.milestone} className="absolute -translate-x-1/2 text-caption text-graphite" style={{ left: `${x(i)}%` }}>
            {p.milestone}
          </span>
        ))}
      </div>
      <p className="mt-4 text-small text-graphite">
        From {points[0].value}% with the first version to {last.value}% now ({last.milestone}: {last.change.toLowerCase()}).
      </p>
    </figure>
  );
}
