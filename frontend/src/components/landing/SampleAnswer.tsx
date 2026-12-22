"use client";

import Image from "next/image";
import Link from "next/link";
import { Fragment, useState } from "react";

import figure from "@/app/landing-figure.json";
import { EvidenceBox, EvidenceMark } from "@/components/ui/Evidence";
import Icon from "@/components/ui/Icon";
import { boxNote } from "@/lib/boxes";

type Mark = (typeof figure.marks)[number];

/** "text[[1]]. more[[2]][[3]]." as text runs and runs of marks with the punctuation after them. */
function parts(marked: string): ({ text: string } | { marks: number[]; punct: string })[] {
  const out: ({ text: string } | { marks: number[]; punct: string })[] = [];
  let last = 0;
  for (const m of marked.matchAll(/((?:\[\[\d{1,2}\]\])+)([.,;:!?]*)/g)) {
    if (m.index > last) out.push({ text: marked.slice(last, m.index) });
    out.push({ marks: [...m[1].matchAll(/\d{1,2}/g)].map((x) => Number(x[0])), punct: m[2] });
    last = m.index + m[0].length;
  }
  if (last < marked.length) out.push({ text: marked.slice(last) });
  return out;
}

/**
 * A real answer from the demo next to the part of the page its evidence
 * mark points at, boxed where the app boxes it. Choosing another mark
 * shows that mark's page.
 */
export default function SampleAnswer() {
  const [n, setN] = useState(1);
  const mark: Mark = figure.marks.find((m) => m.n === n) ?? figure.marks[0];
  const page = figure.pages[String(mark.page) as keyof typeof figure.pages];
  const pieces = parts(figure.marked);

  return (
    <figure className="w-full">
      <div className="overflow-hidden rounded-md border border-rule bg-sheet shadow-dialog">
        <div className="space-y-3 p-4 sm:p-5">
          <p className="ml-auto w-fit max-w-[90%] rounded-md bg-well px-3 py-2 text-small text-ink">{figure.question}</p>
          <p className="text-body text-ink">
            {pieces.map((p, i) =>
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
                        onOpen={() => setN(k)}
                      />
                    );
                  })}
                  {p.punct}
                </span>
              ),
            )}
          </p>
        </div>

        <div className="border-t border-rule bg-well p-3 sm:p-4">
          <div key={n} className="document-page relative bg-white">
            <Image
              src={page.src}
              width={page.width}
              height={page.height}
              sizes="(min-width: 1024px) 34rem, 100vw"
              loading="eager"
              alt={`Page ${mark.page} of the sample report, with evidence ${n} boxed`}
              className="block h-auto w-full"
            />
            {mark.boxes.map((b, i) => (
              <EvidenceBox
                key={i}
                n={i === 0 ? n : undefined}
                draw
                style={{ left: `${b.left}%`, top: `${b.top}%`, width: `${b.width}%`, height: `${b.height}%` }}
              />
            ))}
          </div>
          <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-small text-ink">
            <span className="font-bold">
              Evidence {n}, page {mark.page} of {figure.page_count}
            </span>
            <span className="text-graphite">{boxNote(mark.kind ?? undefined, mark.boxes.length)}</span>
          </p>
          {mark.checked.length > 0 && (
            <p className="mt-1 flex items-center gap-1 text-small text-tick">
              <Icon name="check_circle" size={16} />
              {mark.checked.join(", ")} matched on this page
            </p>
          )}
        </div>
      </div>
      <figcaption className="mt-3 text-small text-graphite">
        A saved answer from the demo, about the annual report of a fictional company ({figure.model}, {figure.seconds.toFixed(1)} s, $
        {figure.cost_usd.toFixed(5)}). Choose a numbered mark to see its evidence, or{" "}
        <Link href="/demo" className="font-bold text-ink underline underline-offset-2">
          open the demo
        </Link>
        .
      </figcaption>
    </figure>
  );
}
