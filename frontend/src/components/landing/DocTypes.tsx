import Image from "next/image";

/**
 * The four kinds of document DocMind reads, each drawn as a small page. A
 * picture in public/landing/doc-<kind>.webp replaces the drawing when present
 * (pass `image`).
 */
type Kind = "annual" | "statement" | "scan" | "amharic";

const DOCS: { kind: Kind; title: string; text: string; image?: string }[] = [
  { kind: "annual", title: "Bank annual reports", text: "Hundreds of pages of statements, notes and the chair's letter." },
  { kind: "statement", title: "Audited statements", text: "Every line item kept with its period, sign and scale." },
  { kind: "scan", title: "Scanned filings", text: "Read with OCR, with a confidence score for every page." },
  { kind: "amharic", title: "Amharic forms", text: "Amharic and English on the same page, read as written." },
];

function Lines({ rows, wide = false }: { rows: number; wide?: boolean }) {
  return (
    <span className="block space-y-1.5">
      {Array.from({ length: rows }, (_, i) => (
        <span key={i} className={`block h-1 rounded-full bg-rule ${i % 3 === 2 ? "w-2/3" : wide ? "w-full" : "w-11/12"}`} />
      ))}
    </span>
  );
}

function TableRows({ highlight }: { highlight: number }) {
  return (
    <span className="block space-y-1.5">
      {[0, 1, 2, 3, 4].map((i) => (
        <span
          key={i}
          className={`flex items-center gap-2 rounded-sm px-1 py-0.5 ${i === highlight ? "bg-highlight/40 ring-1 ring-highlight-line" : ""}`}
        >
          <span className="h-1 flex-1 rounded-full bg-rule" />
          <span className="h-1 w-6 rounded-full bg-line/60" />
          <span className="h-1 w-6 rounded-full bg-line/60" />
        </span>
      ))}
    </span>
  );
}

/** A small page: a white sheet on the tile, a little turned, with the kind's own contents. */
function Page({ kind }: { kind: Kind }) {
  const turn = { annual: "-rotate-3", statement: "rotate-2", scan: "-rotate-2", amharic: "rotate-3" }[kind];
  return (
    <span aria-hidden="true" className={`document-page block w-3/5 rounded-sm bg-white p-3 shadow-lift ${turn}`}>
      {kind === "annual" && (
        <>
          <span className="mb-3 block h-12 rounded-sm bg-brand" />
          <span className="mb-1 block h-1.5 w-3/4 rounded-full bg-ink/70" />
          <span className="mb-3 block h-1 w-1/2 rounded-full bg-line/60" />
          <Lines rows={4} />
        </>
      )}
      {kind === "statement" && (
        <>
          <span className="mb-2 block h-1.5 w-2/3 rounded-full bg-ink/70" />
          <TableRows highlight={0} />
          <span className="mt-2 block border-t border-ink/40 pt-1.5">
            <span className="block h-1 w-1/3 rounded-full bg-ink/60" />
          </span>
        </>
      )}
      {kind === "scan" && (
        <span className="relative block bg-well/60 p-1">
          <span className="mb-2 block h-1.5 w-1/2 rounded-full bg-graphite/50" />
          <Lines rows={6} wide />
          <span className="absolute inset-x-0 top-6 h-6 rounded-sm border-2 border-dashed border-brand" />
        </span>
      )}
      {kind === "amharic" && (
        <span className="block text-ink">
          <span className="mb-1 block text-small font-bold">ዓመታዊ ሪፖርት</span>
          <span className="mb-2 block text-caption text-graphite">Annual report</span>
          <span className="flex items-center justify-between rounded-sm bg-highlight/40 px-1 text-caption ring-1 ring-highlight-line">
            <span>ገቢ</span>
            <span className="tabular-nums">412,650</span>
          </span>
          <span className="mt-1.5 block">
            <Lines rows={3} />
          </span>
        </span>
      )}
    </span>
  );
}

export default function DocTypes() {
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-4 lg:gap-5">
      {DOCS.map((d) => (
        <li key={d.kind}>
          <div className="flex aspect-4/3 items-center justify-center overflow-hidden rounded-lg bg-brand-wash">
            {d.image ? <Image src={d.image} alt="" width={480} height={360} className="h-full w-full object-cover" /> : <Page kind={d.kind} />}
          </div>
          <h3 className="mt-4 text-title font-bold text-ink">{d.title}</h3>
          <p className="mt-1 text-small text-graphite">{d.text}</p>
        </li>
      ))}
    </ul>
  );
}
