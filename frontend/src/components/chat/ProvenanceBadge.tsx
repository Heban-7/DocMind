"use client";

import { useEvidence } from "./EvidenceView";
import Icon from "@/components/ui/Icon";
import { citationBoxes, displayFileName } from "@/lib/boxes";
import type { ProvenanceCitation } from "@/lib/types";

interface ProvenanceBadgeProps {
  citation: ProvenanceCitation;
  /** the citation's number: the same on the mark in the answer and on the box on the page */
  index: number;
}

function shortName(name: string): string {
  if (name.length <= 28) return name;
  const dot = name.lastIndexOf(".");
  const ext = dot > 0 ? name.slice(dot) : "";
  return `${name.slice(0, 22)}…${ext}`;
}

const KIND: Record<string, string> = {
  fact: "cell",
  cell: "cell",
  block: "passage",
};

/** One citation under an answer; opens its page with the cited region boxed. */
export default function ProvenanceBadge({ citation, index }: ProvenanceBadgeProps) {
  const { open } = useEvidence();
  const fileName = displayFileName(citation.document_name);
  const page = citation.page_number ?? 1;
  const boxes = citationBoxes(citation);
  const kind = boxes.length ? KIND[citation.box_kind || ""] || "region" : "page";
  const printed = citation.printed_page && citation.printed_page !== String(page) ? ` (p. ${citation.printed_page})` : "";
  const checked = (citation.checked_numbers || []).length > 0;

  return (
    <button
      type="button"
      onClick={() => open(citation, index)}
      className="group flex w-full min-w-0 items-center gap-2.5 rounded-md bg-glass px-2.5 py-2 text-left ring-1 ring-line/40 transition-shadow hover:ring-2 hover:ring-action"
      title={`${fileName}, page ${page}`}
    >
      {/* the name read out is the words shown, with a few hidden words between them */}
      <span className="sr-only">Evidence </span>
      <span className="flex h-6 min-w-6 shrink-0 items-center justify-center rounded-sm bg-highlight-wash px-1.5 text-caption font-bold text-brand-strong">{index}</span>
      <span className="sr-only">: </span>
      <span className="min-w-0 flex-1 truncate text-caption text-graphite group-hover:text-ink">
        {shortName(fileName)}, page {page}
        {printed}
      </span>
      {checked && (
        <>
          <Icon name="check" size={14} className="text-tick" />
          <span className="sr-only">, figures checked</span>
        </>
      )}
      <span className="sr-only">, the cited </span>
      <span className="shrink-0 text-caption text-graphite">{kind}</span>
    </button>
  );
}
