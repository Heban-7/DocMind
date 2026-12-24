"use client";

import { useState } from "react";

import { reviewField } from "@/lib/api";
import type { ExtractedField, FieldStatus } from "@/lib/types";

/**
 * The currency of a money field's unit as printed ("ETB thousands", "Birr'000",
 * "In Bn. of Birr"): its value is already multiplied out, so the scale words
 * would count it twice ("277,725,000 ETB thousands").
 */
function currencyOf(unit: string): string {
  return unit
    .replace(/'\s*0{3}|\b0{3}s?\b|\b(?:thousands?|millions?|billions?|mn|bn|in|of)\b\.?/gi, " ")
    .replace(/[()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function formatValue(f: Pick<ExtractedField, "value" | "type" | "unit">): string {
  const v = f.value;
  if (v == null || v === "") return "—";
  if (Array.isArray(v)) return `${v.length} line${v.length === 1 ? "" : "s"}`;
  if (typeof v === "number") {
    const s = v.toLocaleString(undefined, { maximumFractionDigits: 2 });
    const unit = f.unit ? (f.type === "money" ? currencyOf(f.unit) : f.unit) : "";
    return unit ? `${s} ${unit}` : s;
  }
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

export const STATUS: Record<FieldStatus, { label: string; cls: string }> = {
  auto: { label: "Accepted", cls: "bg-tick-wash text-tick border-tick/40" },
  needs_review: { label: "Needs review", cls: "bg-query-wash text-query border-query/40" },
  missing: { label: "Not found", cls: "bg-well text-graphite border-rule" },
  confirmed: { label: "Confirmed", cls: "bg-well text-ink border-rule" },
  corrected: { label: "Corrected", cls: "bg-well text-ink border-rule" },
  rejected: { label: "Rejected", cls: "bg-query-wash text-query border-query/40" },
};

export function StatusChip({ status }: { status: FieldStatus }) {
  const s = STATUS[status] || STATUS.missing;
  return <span className={`text-caption px-1.5 py-0.5 rounded-sm border font-bold whitespace-nowrap ${s.cls}`}>{s.label}</span>;
}

interface ReviewActionsProps {
  docId: string;
  field: ExtractedField;
  schema?: string;
  onSaved: (f: ExtractedField) => void;
}

/** Confirm, correct or reject one field; the machine's value is kept when corrected. */
export function ReviewActions({ docId, field, schema, onSaved }: ReviewActionsProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isList = field.type === "list";

  const act = async (action: "confirm" | "correct" | "reject", value?: unknown) => {
    setBusy(true);
    setError(null);
    try {
      const saved = await reviewField(docId, field.field, action, { value, schema });
      onSaved({ ...field, ...saved });
      setEditing(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (editing) {
    return (
      <form
        className="flex flex-wrap items-center gap-1"
        onSubmit={(e) => {
          e.preventDefault();
          if (draft.trim()) act("correct", draft.trim());
        }}
      >
        <label className="sr-only" htmlFor={`fix-${field.field}`}>
          Correct value for {field.label || field.field}
        </label>
        <input
          id={`fix-${field.field}`}
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={field.type === "date" ? "2023-06-30" : field.type === "money" ? "1,234,567" : "value"}
          className="w-36 px-2 py-1 text-caption rounded-sm border border-line bg-transparent"
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.stopPropagation();
              setEditing(false);
            }
          }}
        />
        <button
          type="submit"
          disabled={busy || !draft.trim()}
          className="text-caption px-2 py-1 rounded-sm bg-brand text-on-brand disabled:opacity-40"
        >
          Save
        </button>
        <button type="button" onClick={() => setEditing(false)} className="text-caption px-2 py-1 rounded-sm hover:bg-well">
          Cancel
        </button>
        {error && (
          <span role="alert" className="text-caption text-query w-full">
            {error}
          </span>
        )}
      </form>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-1">
      <button
        type="button"
        disabled={busy || field.value == null}
        onClick={() => act("confirm")}
        className="text-caption px-2 py-1 rounded-sm border border-line hover:border-tick hover:text-tick disabled:opacity-40"
        aria-label={`Confirm ${field.label || field.field}`}
      >
        Confirm
      </button>
      {!isList && (
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setDraft(field.value == null || typeof field.value === "object" ? "" : String(field.value));
            setEditing(true);
          }}
          className="text-caption px-2 py-1 rounded-sm border border-line hover:border-ink hover:text-ink disabled:opacity-40"
          aria-label={`Correct ${field.label || field.field}`}
        >
          Correct
        </button>
      )}
      <button
        type="button"
        disabled={busy}
        onClick={() => act("reject")}
        className="text-caption px-2 py-1 rounded-sm border border-line hover:border-query hover:text-query disabled:opacity-40"
        aria-label={`Reject ${field.label || field.field}`}
      >
        Reject
      </button>
      {error && (
        <span role="alert" className="text-caption text-query w-full">
          {error}
        </span>
      )}
    </div>
  );
}
