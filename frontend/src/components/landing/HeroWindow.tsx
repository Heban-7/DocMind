"use client";

import Image from "next/image";
import { Fragment, useState, type CSSProperties } from "react";

import figure from "@/app/landing-figure.json";
import { EvidenceBox, EvidenceMark } from "@/components/ui/Evidence";
import Icon from "@/components/ui/Icon";
import { boxNote } from "@/lib/boxes";

type Mark = (typeof figure.marks)[number];
type Piece = { text: string } | { marks: number[]; punct: string };

/** "text[[1]]. more[[2]][[3]]." as text runs and runs of marks with the punctuation after them. */
function parts(marked: string): Piece[] {
  const out: Piece[] = [];
  let last = 0;
  for (const m of marked.matchAll(/((?:\[\[\d{1,2}\]\])+)([.,;:!?]*)/g)) {
    if (m.index > last) out.push({ text: marked.slice(last, m.index) });
    out.push({ marks: [...m[1].matchAll(/\d{1,2}/g)].map((x) => Number(x[0])), punct: m[2] });
    last = m.index + m[0].length;
  }
  if (last < marked.length) out.push({ text: marked.slice(last) });
  return out;
}

const KIND: Record<string, string> = { fact: "cell", cell: "cell", block: "passage" };

/** One step of the opening sequence, `ms` after the page loads; shown at once with reduced motion. */
const rise = (ms: number): CSSProperties => ({ animationDelay: `${ms}ms` });

/**
 * The landing page's product window: a real answer DocMind gave about the
 * sample report, beside the part of the page its mark points at. On load the
 * question, the answer and the page come in, then the highlighter sweeps
 * across the figure. Choosing another mark shows that mark's page.
 */
export default function HeroWindow() {
  const [n, setN] = useState(1);
  const [touched, setTouched] = useState(false);
  const mark: Mark = figure.marks.find((m) => m.n === n) ?? figure.marks[0];
  const page = figure.pages[String(mark.page) as keyof typeof figure.pages];
  const choose = (k: number) => {
    setTouched(true);
    setN(k);
  };

  return (
    <div className="overflow-hidden rounded-lg bg-sheet text-ink shadow-window">
      {/* the app's own header bar */}
      <div className="flex h-12 items-center gap-3 border-b border-rule px-4">
        <Image src="/logo.jpg" alt="" width={22} height={22} className="h-5.5 w-5.5 rounded-sm object-cover" />
        <span className="min-w-0 truncate text-small font-bold">Abay Office Supplies PLC, annual report 2025</span>
        <span className="hidden items-center gap-1 rounded-full bg-tick-wash px-2 py-0.5 text-caption font-bold text-tick sm:inline-flex">
          <Icon name="check_circle" size={14} />
          Ready
        </span>
        <span className="ml-auto hidden text-caption text-graphite sm:block">{figure.page_count} pages</span>
      </div>

      <div className="grid md:grid-cols-5">
        {/* the conversation */}
        <div className="space-y-4 p-5 md:col-span-2 md:p-6">
          <p
            style={rise(200)}
            className="ml-auto w-fit max-w-11/12 animate-rise rounded-lg rounded-br-sm bg-brand px-4 py-2.5 text-small text-on-brand"
          >
            {figure.question}
          </p>
          <div style={rise(700)} className="animate-rise">
            <p className="mb-1.5 flex items-center gap-2 text-caption font-bold text-graphite">
              <Image src="/logo.jpg" alt="" width={18} height={18} className="h-4.5 w-4.5 rounded-sm object-cover" />
              DocMind
            </p>
            <p className="text-body">
              {parts(figure.marked).map((p, i) =>
                "text" in p ? (
                  <Fragment key={i}>{p.text}</Fragment>
                ) : (
                  <span key={i} className="whitespace-nowrap">
                    {"\u2060"}
                    {p.marks.map((k) => {
                      const m = figure.marks.find((x) => x.n === k);
                      return (
                        <EvidenceMark
                          key={k}
                          n={k}
                          state={m && m.checked.length ? "checked" : "unchecked"}
                          where={m ? `page ${m.page}` : undefined}
                          pressed={k === n}
                          onOpen={() => choose(k)}
                        />
                      );
                    })}
                    {p.punct}
                  </span>
                ),
              )}
            </p>
            <ol aria-label="Evidence" className="mt-4 space-y-1.5">
              {figure.marks.map((m) => (
                <li key={m.n}>
                  <button
                    type="button"
                    onClick={() => choose(m.n)}
                    aria-pressed={m.n === n}
                    className={`flex w-full items-center gap-2 rounded-md border px-2.5 py-1.5 text-left text-caption transition-colors ${
                      m.n === n ? "border-brand bg-brand-wash" : "border-rule hover:border-line"
                    }`}
                  >
                    <span className="sr-only">Evidence </span>
                    <span className="rounded-sm border border-highlight-line/60 bg-highlight-wash px-1.5 font-bold">{m.n}</span>
                    <span className="sr-only">: </span>
                    <span className="flex-1 text-graphite">Page {m.page}</span>
                    {m.checked.length > 0 && (
                      <>
                        <Icon name="check" size={14} className="text-tick" />
                        <span className="sr-only">, figures checked</span>
                      </>
                    )}
                    <span className="sr-only">, the cited </span>
                    <span className="rounded-sm bg-well px-1.5 text-ink">{KIND[m.kind ?? ""] ?? "region"}</span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        </div>

        {/* the page, with the figure boxed */}
        <div style={rise(400)} className="animate-rise border-t border-rule bg-well p-4 md:col-span-3 md:border-t-0 md:border-l md:p-6">
          <div
            key={n}
            className="document-page relative rounded-sm bg-white shadow-lift"
            style={{ "--draw-delay": touched ? "0ms" : "1300ms" } as CSSProperties}
          >
            <Image
              src={page.src}
              width={page.width}
              height={page.height}
              sizes="(min-width: 1216px) 44rem, (min-width: 768px) 58vw, 100vw"
              loading="eager"
              fetchPriority="high"
              alt={`Page ${mark.page} of the sample report, with evidence ${n} boxed`}
              className="block h-auto w-full rounded-sm"
            />
            <span style={rise(touched ? 0 : 1200)} className="absolute inset-0 animate-rise">
              {mark.boxes.map((b, i) => (
                <EvidenceBox
                  key={i}
                  n={i === 0 ? n : undefined}
                  draw
                  slow={!touched}
                  style={{ left: `${b.left}%`, top: `${b.top}%`, width: `${b.width}%`, height: `${b.height}%` }}
                />
              ))}
            </span>
          </div>
          <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-small">
            <span className="font-bold">
              Evidence {n}, page {mark.page} of {figure.page_count}
            </span>
            <span className="text-graphite">{boxNote(mark.kind ?? undefined, mark.boxes.length)}</span>
          </p>
          {mark.checked.length > 0 && (
            <p className="mt-1 flex items-center gap-1 text-small font-bold text-tick">
              <Icon name="check_circle" size={16} />
              {mark.checked.join(", ")} matched on this page
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
