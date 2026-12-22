export interface MilestoneBar {
  milestone: string;
  change: string;
  value: number;
}

const TICKS = [0, 25, 50, 75, 100];

/**
 * One measure across milestones, as columns on a 0 to 100% scale. Drawn in
 * HTML so the words keep their size on a phone. Only the first and the last
 * column carry their value; each column shows its value and change on hover,
 * and the table under the chart holds every number.
 */
export default function MilestoneBars({ bars, title, unit = "%" }: { bars: MilestoneBar[]; title: string; unit?: string }) {
  const labelled = new Set([0, bars.length - 1]);
  return (
    <figure className="max-w-3xl">
      <figcaption className="mb-3 text-body font-bold text-ink">{title}</figcaption>
      <div className="flex">
        {/* the scale */}
        <div aria-hidden="true" className="relative h-56 w-10 shrink-0">
          {TICKS.map((t) => (
            <span key={t} className="absolute right-2 translate-y-1/2 text-caption text-graphite tabular-nums" style={{ bottom: `${t}%` }}>
              {t}
              {unit}
            </span>
          ))}
        </div>
        <div className="relative h-56 flex-1 border-b border-line">
          {TICKS.slice(1).map((t) => (
            <span key={t} aria-hidden="true" className="absolute inset-x-0 border-t border-rule" style={{ bottom: `${t}%` }} />
          ))}
          <ol className="absolute inset-0 flex items-end justify-around">
            {bars.map((b, i) => (
              <li key={b.milestone} className="group relative flex h-full flex-1 flex-col items-center justify-end">
                <span className="sr-only">
                  {b.milestone}: {b.value}
                  {unit}, {b.change}.
                </span>
                {labelled.has(i) && (
                  <span aria-hidden="true" className="mb-1 text-caption font-bold text-ink tabular-nums">
                    {b.value}
                    {unit}
                  </span>
                )}
                <span aria-hidden="true" className="w-6 rounded-t-sm bg-ink" style={{ height: `${b.value}%` }} />
                {/* hover: the value and what changed */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-full z-10 mb-2 hidden w-48 rounded-md border border-rule bg-sheet p-2 text-caption text-ink shadow-dialog group-hover:block"
                >
                  <span className="font-bold">
                    {b.milestone}: {b.value}
                    {unit}
                  </span>
                  <span className="block text-graphite">{b.change}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      </div>
      <div aria-hidden="true" className="ml-10 flex justify-around">
        {bars.map((b) => (
          <span key={b.milestone} className="flex-1 pt-1 text-center text-caption text-graphite">
            {b.milestone}
          </span>
        ))}
      </div>
    </figure>
  );
}
