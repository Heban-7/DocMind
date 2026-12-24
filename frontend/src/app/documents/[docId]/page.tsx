"use client";

import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { Suspense, use, useCallback, useEffect, useMemo, useRef, useState } from "react";

import DeleteReport from "@/components/documents/DeleteReport";
import AppShell, { Card, ErrorNote } from "@/components/layout/AppShell";
import { formatValue, ReviewActions, StatusChip } from "@/components/fields/FieldRow";
import {
  downloadExport,
  fetchDocumentStatus,
  fetchFields,
  fetchLedger,
  fetchSchemas,
  isPassing,
  requestFields,
} from "@/lib/api";
import { displayFileName, fieldBox } from "@/lib/boxes";
import { wayBack } from "@/lib/paths";
import type { DocumentInfo, DocumentLedger, ExtractedField, FieldExtraction, SchemaInfo } from "@/lib/types";

const PdfPageViewer = dynamic(() => import("@/components/pdf/PdfPageViewer"), {
  ssr: false,
  loading: () => <p className="text-small text-graphite p-4 text-center">Loading the viewer…</p>,
});

export default function DocumentPage({ params }: { params: Promise<{ docId: string }> }) {
  const { docId } = use(params);
  return (
    <Suspense>
      <DocumentView docId={docId} />
    </Suspense>
  );
}

function DocumentView({ docId }: { docId: string }) {
  const search = useSearchParams();
  const [doc, setDoc] = useState<DocumentInfo | null>(null);
  const [schemas, setSchemas] = useState<SchemaInfo[]>([]);
  const [picked, setSchema] = useState<string>(search.get("schema") || "");
  // until someone picks one: the form that fits this document, else the first
  const schema = picked || doc?.suggested_schema || schemas[0]?.name || "";
  const [extraction, setExtraction] = useState<FieldExtraction | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [ledger, setLedger] = useState<DocumentLedger | null>(null);
  const [tab, setTab] = useState<"fields" | "pages">(search.get("tab") === "pages" ? "pages" : "fields");
  const [selected, setSelected] = useState<string | null>(search.get("field"));
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  // the report itself, asked again every two seconds while it is being read
  const reading = !!doc && doc.status !== "indexed" && doc.status !== "failed";
  useEffect(() => {
    let live = true;
    const ask = () =>
      fetchDocumentStatus(docId)
        .then((d) => live && setDoc(d))
        // the server may be back at the next try: only a first failure is worth a message
        .catch((e) => live && !reading && setError(e.message));
    if (!reading) void ask();
    const timer = reading ? setInterval(ask, 2000) : undefined;
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [docId, reading]);

  useEffect(() => {
    fetchSchemas()
      .then(setSchemas)
      .catch((e) => setError(e.message));
  }, [docId]);

  // the newest extraction of any schema first; then the chosen schema's
  const newest = useRef(0);
  const load = useCallback(
    async (name?: string, again = false) => {
      const n = ++newest.current;
      try {
        const ex = await fetchFields(docId, name);
        // a slower answer for the schema chosen before must not replace this one
        if (n === newest.current) setExtraction(ex);
      } catch (e) {
        // a repeated check may miss once: the next one is two seconds away
        if (n === newest.current && !(again && isPassing(e))) setError((e as Error).message);
      }
    },
    [docId],
  );

  useEffect(() => {
    const wanted = search.get("field");
    let live = true;
    fetchFields(docId, search.get("schema") || undefined)
      .then((ex) => {
        if (!live) return;
        setExtraction(ex);
        if (ex) setSchema(ex.schema);
        const f = ex?.fields.find((x) => x.field === wanted);
        if (f?.page) setPage(f.page);
      })
      .catch((e) => live && setError((e as Error).message))
      .finally(() => live && setLoaded(true));
    return () => {
      live = false;
    };
  }, [docId, search]);

  // while the worker reads the fields, ask again every two seconds
  const running = extraction?.status === "queued" || extraction?.status === "running";
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => load(extraction?.schema, true), 2000);
    return () => clearInterval(t);
  }, [running, load, extraction?.schema]);

  useEffect(() => {
    if (tab !== "pages" || ledger || reading) return;
    fetchLedger(docId)
      .then(setLedger)
      .catch((e) => setError(e.message));
  }, [tab, ledger, reading, docId]);

  const field = useMemo(() => extraction?.fields.find((f) => f.field === selected) || null, [extraction, selected]);

  const start = async () => {
    if (!schema) return;
    setStarting(true);
    setError(null);
    try {
      await requestFields(docId, schema);
      await load(schema);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setStarting(false);
    }
  };

  const update = (f: ExtractedField) =>
    setExtraction((ex) => (ex ? { ...ex, fields: ex.fields.map((x) => (x.field === f.field ? { ...x, ...f } : x)) } : ex));

  const fileName = displayFileName(doc?.file_name);
  const form = schemas.find((s) => s.name === schema);
  const sameSchema = extraction && extraction.schema === schema;

  return (
    <AppShell
      title={fileName}
      close={wayBack(docId, search)}
      actions={
        doc && (
          <div className="flex flex-wrap items-center gap-4 text-small text-graphite">
            <span role="status">
              {doc.page_count} pages · {doc.status === "indexed" ? "ready" : reading ? `${Math.round(100 * (doc.progress ?? 0))}% read` : "not read"}
            </span>
            <DeleteReport docId={docId} fileName={fileName} />
          </div>
        )
      }
    >
      <ErrorNote message={error ?? (doc?.status === "failed" ? `This report could not be read: ${doc.error || "unknown error"} Upload it again to retry.` : null)} />
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] gap-5">
        <Card className="h-[78vh] !p-0 overflow-hidden">
          <PdfPageViewer
            docId={docId}
            page={page}
            onPageChange={setPage}
            boxes={field ? fieldBox(field.bbox, field.label, field.grounded !== false) : []}
            boxesPage={field?.page ?? undefined}
          />
        </Card>

        <div className="space-y-4 min-w-0">
          <div role="tablist" aria-label="Document views" className="flex gap-1">
            {(["fields", "pages"] as const).map((t) => (
              <button
                key={t}
                role="tab"
                type="button"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className={`rounded-full px-4 py-2 text-small font-bold ${tab === t ? "bg-highlight-wash text-brand-strong" : "text-graphite hover:bg-line/20 hover:text-ink"}`}
              >
                {t === "fields" ? "Fields" : "How each page was read"}
              </button>
            ))}
          </div>

          {tab === "fields" && (
            <Card>
              <div className="flex flex-wrap items-end gap-2 mb-3">
                <label className="text-caption text-graphite flex flex-col gap-1">
                  Schema
                  <select
                    value={schema}
                    onChange={(e) => {
                      setSchema(e.target.value);
                      load(e.target.value);
                    }}
                    className="rounded-md border border-line bg-paper px-3 py-2 text-small text-ink"
                  >
                    {schemas.map((s) => (
                      <option key={s.name} value={s.name}>{s.label}</option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  onClick={start}
                  disabled={!schema || starting || running || doc?.status !== "indexed"}
                  className="h-9 rounded-full bg-action px-4 text-small font-bold text-on-action hover:bg-action-strong disabled:opacity-40"
                  title={doc?.status !== "indexed" ? "The document is still being read" : undefined}
                >
                  {running ? "Reading the fields…" : sameSchema ? "Read again" : "Read the fields"}
                </button>
                {sameSchema && extraction.status === "done" && (
                  <div className="ml-auto flex gap-1">
                    <button type="button" onClick={() => downloadExport(schema, "csv", [docId]).catch((e) => setError(e.message))} className="h-9 rounded-full border border-line px-3.5 text-caption font-bold hover:bg-well">
                      CSV
                    </button>
                    <button type="button" onClick={() => downloadExport(schema, "xlsx", [docId]).catch((e) => setError(e.message))} className="h-9 rounded-full border border-line px-3.5 text-caption font-bold hover:bg-well">
                      Excel
                    </button>
                  </div>
                )}
              </div>
              <p className="text-caption text-graphite mb-3">
                {form?.description}
                {sameSchema && extraction.status === "done" && form?.fields.some((f) => f.type === "list") && " The CSV has one row per document; Excel also has every line."}
              </p>

              {!loaded ? (
                <p className="text-small text-graphite">Loading…</p>
              ) : !sameSchema ? (
                <p className="text-small text-graphite">
                  {reading ? "The report is still being read. Its fields can be read once every page is done." : "No fields read with this schema yet."}
                </p>
              ) : extraction.status === "failed" ? (
                <p role="alert" className="text-small text-query">Reading the fields failed: {extraction.error}</p>
              ) : running ? (
                <p className="text-small text-graphite" role="status">DocMind is reading the fields. This usually takes 10 to 40 seconds.</p>
              ) : (
                <FieldsTable
                  docId={docId}
                  extraction={extraction}
                  selected={selected}
                  onSelect={(f) => {
                    setSelected(f.field);
                    if (f.page) setPage(f.page);
                  }}
                  onSaved={update}
                />
              )}
            </Card>
          )}

          {tab === "pages" && (
            <Card>
              {!ledger ? (
                <p className="text-small text-graphite">{reading ? "The report is still being read. Its pages are listed here once it is done." : "Loading…"}</p>
              ) : (
                <LedgerTable ledger={ledger} onOpen={setPage} />
              )}
            </Card>
          )}
        </div>
      </div>
    </AppShell>
  );
}

function FieldsTable({
  docId,
  extraction,
  selected,
  onSelect,
  onSaved,
}: {
  docId: string;
  extraction: FieldExtraction;
  selected: string | null;
  onSelect: (f: ExtractedField) => void;
  onSaved: (f: ExtractedField) => void;
}) {
  const broken = (extraction.rules || []).filter((r) => !r.passed);
  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full text-small">
          <thead>
            <tr className="text-left text-caption text-graphite border-b border-rule">
              <th className="py-2 pr-2 font-semibold">Field</th>
              <th className="py-2 pr-2 font-semibold">Value</th>
              <th className="py-2 pr-2 font-semibold">Page</th>
              <th className="py-2 pr-2 font-semibold">Status</th>
              <th className="py-2 font-semibold"><span className="sr-only">Review</span></th>
            </tr>
          </thead>
          <tbody>
            {extraction.fields.map((f) => (
              <tr
                key={f.field}
                className={`border-b border-rule align-top ${selected === f.field ? "bg-brand-wash" : ""}`}
              >
                <td className="py-2 pr-2">
                  <button
                    type="button"
                    onClick={() => onSelect(f)}
                    disabled={!f.page}
                    className="text-left font-medium hover:text-ink disabled:hover:text-inherit"
                    aria-label={f.page ? `${f.label || f.field}: show on page ${f.page}` : f.label || f.field}
                  >
                    {f.label || f.field}
                  </button>
                  {f.reasons.length > 0 && <p className="text-caption text-query">{f.reasons.join("; ")}</p>}
                </td>
                <td className="py-2 pr-2 tabular-nums">
                  {formatValue(f)}
                  {f.printed && String(f.printed) !== formatValue(f) && (
                    <span className="block text-caption text-graphite">printed “{f.printed}”</span>
                  )}
                </td>
                <td className="py-2 pr-2">{f.page ?? "—"}</td>
                <td className="py-2 pr-2">
                  <StatusChip status={f.status} />
                  <span className="block text-caption text-graphite mt-0.5">{Math.round(f.confidence * 100)}% sure</span>
                </td>
                <td className="py-2">
                  <ReviewActions docId={docId} field={f} schema={extraction.schema} onSaved={onSaved} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3 text-caption text-graphite space-y-1">
        {broken.length ? (
          broken.map((r) => (
            <p key={r.name} className="text-query">
              Check failed: {r.name.replaceAll("_", " ")}{r.detail ? ` (${r.detail})` : ""}{r.soft ? ", a soft check" : ""}
            </p>
          ))
        ) : (
          <p>Every check of the schema holds ({(extraction.rules || []).length} checks).</p>
        )}
        <p>
          Read by {extraction.model || "the server model"} from pages {extraction.pages_read.join(", ") || "—"} in{" "}
          {extraction.seconds != null ? `${extraction.seconds.toFixed(1)} s` : "—"} for ${extraction.cost_usd.toFixed(4)}.
        </p>
      </div>
    </>
  );
}

function LedgerTable({ ledger, onOpen }: { ledger: DocumentLedger; onOpen: (p: number) => void }) {
  return (
    <>
      <p className="text-caption text-graphite mb-3">
        {Object.entries(ledger.engines)
          .map(([e, n]) => `${n} page${n === 1 ? "" : "s"} by ${e.replace("_", " ")}`)
          .join(" · ")}
        {` · ${ledger.seconds.toFixed(1)} s · $${ledger.cost_usd.toFixed(4)} in model calls · ${ledger.needs_review} flagged`}
      </p>
      <div className="overflow-auto max-h-[60vh]">
        <table className="w-full text-small">
          <thead className="sticky top-0 bg-sheet">
            <tr className="text-left text-caption text-graphite border-b border-rule">
              <th className="py-2 pr-2 font-semibold">Page</th>
              <th className="py-2 pr-2 font-semibold">Read by</th>
              <th className="py-2 pr-2 font-semibold">Confidence</th>
              <th className="py-2 pr-2 font-semibold">Time</th>
              <th className="py-2 pr-2 font-semibold">Cost</th>
              <th className="py-2 font-semibold">Flags</th>
            </tr>
          </thead>
          <tbody>
            {ledger.pages.map((p) => (
              <tr key={p.page} className={`border-b border-rule ${p.needs_review ? "bg-query-wash" : ""}`}>
                <td className="py-1.5 pr-2">
                  <button type="button" onClick={() => onOpen(p.page)} className="hover:text-ink underline-offset-2 hover:underline" aria-label={`Show page ${p.page}`}>
                    {p.page}
                  </button>
                </td>
                <td className="py-1.5 pr-2">{p.engine.replace("_", " ")}</td>
                <td className="py-1.5 pr-2 tabular-nums">{Math.round(p.confidence * 100)}%</td>
                <td className="py-1.5 pr-2 tabular-nums">{p.seconds.toFixed(1)} s</td>
                <td className="py-1.5 pr-2 tabular-nums">{p.cost_usd ? `$${p.cost_usd.toFixed(4)}` : "—"}</td>
                <td className="py-1.5 text-caption text-query">{p.flags.join("; ")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
