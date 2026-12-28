"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import AppShell, { Card, ErrorNote } from "@/components/layout/AppShell";
import { formatValue, ReviewActions } from "@/components/fields/FieldRow";
import EmptyState from "@/components/ui/EmptyState";
import Panel from "@/components/ui/Panel";
import { downloadExport, fetchReviewQueue, fetchSchemas } from "@/lib/api";
import { displayFileName } from "@/lib/boxes";
import { fieldsPath } from "@/lib/paths";
import type { ExtractedField, ReviewItem, SchemaInfo } from "@/lib/types";

const groupKey = (i: ReviewItem) => `${i.document_id}/${i.schema}`;
const itemKey = (i: ReviewItem) => `${groupKey(i)}/${i.field}`;

/** Every field the extractor was unsure of, across the account's documents. */
export default function ReviewPage() {
  const [items, setItems] = useState<ReviewItem[] | null>(null);
  const [schemas, setSchemas] = useState<SchemaInfo[]>([]);
  const [done, setDone] = useState<Record<string, ExtractedField["status"]>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchReviewQueue().then(setItems).catch((e) => setError(e.message));
    fetchSchemas().then(setSchemas).catch(() => setSchemas([]));
  }, []);

  // one card per report and schema: a report can be read with several
  const groups = useMemo(() => {
    const out = new Map<string, ReviewItem[]>();
    for (const it of items || []) out.set(groupKey(it), [...(out.get(groupKey(it)) || []), it]);
    return Array.from(out.entries());
  }, [items]);

  const left = (items || []).filter((i) => !done[itemKey(i)]).length;
  const label = (name: string) => schemas.find((s) => s.name === name)?.label || name;

  return (
    <AppShell
      title="Review"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          {schemas.map((s) => (
            <div key={s.name} className="flex items-center gap-1 text-caption">
              <span className="text-graphite">{s.label}:</span>
              <button type="button" onClick={() => downloadExport(s.name, "csv").catch((e) => setError(e.message))} className="rounded-full border border-line px-3.5 py-1.5 font-bold hover:bg-well">
                CSV
              </button>
              <button type="button" onClick={() => downloadExport(s.name, "xlsx").catch((e) => setError(e.message))} className="rounded-full border border-line px-3.5 py-1.5 font-bold hover:bg-well">
                Excel
              </button>
            </div>
          ))}
        </div>
      }
    >
      <ErrorNote message={error} />
      {items != null && !left ? (
        <Panel>
          <EmptyState icon="fact_check" title="Nothing to review">
            Values that need a person appear here after a document&apos;s fields are read. Open a document from the
            Documents list in the chat and choose Read the fields.
          </EmptyState>
        </Panel>
      ) : (
        <p className="text-small text-graphite mb-4">
          {items == null
            ? "Loading…"
            : `${left} value${left === 1 ? "" : "s"} to check. Open one to see where it was read on the page; the exports mark these cells yellow until they are checked.`}
        </p>
      )}
      <div className="space-y-4">
        {groups.map(([group, fields]) => {
          const d = fields[0];
          return (
            <Card key={group} title={`${displayFileName(d.file_name)} · ${label(d.schema)}`}>
              <ul className="divide-y divide-rule">
                {fields.map((f) => {
                  const key = itemKey(f);
                  const status = done[key];
                  return (
                    <li key={key} className="py-2 flex flex-wrap items-start gap-3">
                      <div className="min-w-[12rem] flex-1">
                        <p className="font-medium text-small">{schemas.find((s) => s.name === f.schema)?.fields.find((x) => x.name === f.field)?.label || f.field}</p>
                        <p className="text-small tabular-nums">
                          {formatValue(f)}
                          {f.printed ? <span className="text-caption text-graphite"> · printed “{f.printed}”</span> : null}
                        </p>
                        {f.reasons.length > 0 && <p className="text-caption text-query">{f.reasons.join("; ")}</p>}
                      </div>
                      <Link
                        href={fieldsPath(f.document_id, { from: "review", schema: f.schema, field: f.field })}
                        className="self-center text-caption font-bold text-brand underline underline-offset-2 hover:no-underline"
                      >
                        {f.page ? `See page ${f.page}` : "Open the document"}
                      </Link>
                      <div className="self-center">
                        {status ? (
                          <span className="text-caption text-graphite" role="status">{status === "confirmed" ? "Confirmed" : status === "corrected" ? "Corrected" : "Rejected"}</span>
                        ) : (
                          <ReviewActions
                            docId={f.document_id}
                            field={{ ...f, type: schemas.find((s) => s.name === f.schema)?.fields.find((x) => x.name === f.field)?.type }}
                            schema={f.schema}
                            onSaved={(saved) => setDone((m) => ({ ...m, [key]: saved.status }))}
                          />
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </Card>
          );
        })}
      </div>
    </AppShell>
  );
}
