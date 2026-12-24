import type { CSSProperties } from "react";

import Icon from "@/components/ui/Icon";

/** Whether the number checker matched the figure against its evidence. */
export type EvidenceState = "checked" | "failed" | "unchecked";

const STATE_WORD: Record<EvidenceState, string> = {
  checked: "checked against the page",
  failed: "did not match the page",
  unchecked: "not checked",
};

interface EvidenceMarkProps {
  /** the citation's number, the same on the box drawn on the page */
  n: number;
  state?: EvidenceState;
  /** "page 16" */
  where?: string;
  onOpen?: () => void;
  /** the mark whose box is shown now, where one box is shown at a time */
  pressed?: boolean;
}

/**
 * The evidence mark: a numbered highlighter tab after a figure in an answer.
 * The same number sits on the corner of the box drawn on the source page.
 */
export function EvidenceMark({ n, state = "unchecked", where, onOpen, pressed }: EvidenceMarkProps) {
  const label = `Evidence ${n}${where ? `, ${where}` : ""}, ${STATE_WORD[state]}`;
  const body = (
    <>
      <span>{n}</span>
      {state === "checked" && <Icon name="check" size={12} className={pressed ? "" : "text-tick group-hover/mark:text-current"} />}
      {state === "failed" && <Icon name="error" size={12} className="text-query" />}
    </>
  );
  const cls =
    "group/mark mx-0.5 inline-flex h-6 min-w-6 items-center justify-center gap-0.5 rounded-sm bg-highlight-wash px-1.5 align-[0.12em] font-sans text-caption leading-none font-bold text-brand-strong";
  return onOpen ? (
    <button
      type="button"
      onClick={onOpen}
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      className={`${cls} transition-colors hover:bg-action hover:text-on-action ${pressed ? "bg-action! text-on-action!" : ""}`}
    >
      {body}
    </button>
  ) : (
    <span role="note" aria-label={label} title={label} className={cls}>
      {body}
    </span>
  );
}

interface EvidenceBoxProps {
  /** position and size on the drawn page, in CSS pixels */
  style: CSSProperties;
  n?: number;
  /** where the number goes, in pixels from the box's left edge: the page margin, so it covers no figure */
  markLeft?: number;
  /** "secondary" marks where a model said it read a value it could not ground: dashed, no fill */
  tone?: "primary" | "secondary";
  label?: string;
  /** draw the highlighter across once, when the box first appears */
  draw?: boolean;
}

/**
 * The box drawn on a document page around the cell or passage that prints a
 * cited figure. Lives inside a `.document-page`, which keeps the light-theme
 * evidence colours because the page itself is always white.
 */
export function EvidenceBox({ style, n, markLeft, tone = "primary", label, draw = false }: EvidenceBoxProps) {
  // spans, so a box can sit inside a paragraph as well as over a page
  return (
    <span
      aria-hidden="true"
      data-evidence-box=""
      title={label}
      style={style}
      className={`absolute pointer-events-none rounded-sm border-2 ${
        tone === "secondary" ? "border-dashed border-graphite" : "border-highlight-line"
      }`}
    >
      {/* the highlighter fill, drawn across once (reduced motion: shown at once) */}
      {tone === "primary" && (
        <span
          className={`absolute inset-0 bg-highlight/30 mix-blend-multiply ${draw ? "animate-draw" : ""}`} />
      )}
      {/* the number sits outside the box: in the page margin when the caller knows
          where that is (a wide table leaves no room beside a cell), else to its right */}
      {n != null && (
        <span
          style={markLeft == null ? undefined : { left: markLeft, marginLeft: 0 }}
          className="absolute left-full top-1/2 ml-1 -translate-y-1/2 min-w-5 h-5 px-1 rounded-sm bg-highlight text-black text-caption font-bold leading-5 text-center shadow-dialog"
        >
          {n}
        </span>
      )}
    </span>
  );
}
