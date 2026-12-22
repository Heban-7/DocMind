"use client";

import dynamic from "next/dynamic";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";

import Icon from "@/components/ui/Icon";
import IconButton from "@/components/ui/IconButton";
import Modal from "@/components/ui/Modal";
import StatusTag from "@/components/ui/StatusTag";
import { fetchLedger, fetchPdfLink } from "@/lib/api";
import { boxNote, citationBoxes, displayFileName } from "@/lib/boxes";
import type { LedgerPage, ProvenanceCitation } from "@/lib/types";

const PdfPageViewer = dynamic(() => import("@/components/pdf/PdfPageViewer"), {
  ssr: false,
  loading: () => <p className="p-4 text-center text-small text-graphite">Loading the page…</p>,
});

interface Opened {
  citation: ProvenanceCitation;
  n: number;
}

interface EvidenceApi {
  opened: Opened | null;
  open: (citation: ProvenanceCitation, n: number) => void;
  close: () => void;
  /** the demo serves its PDFs as public files instead of through the API */
  fileUrlFor?: (citation: ProvenanceCitation) => string | undefined;
}

const EvidenceContext = createContext<EvidenceApi>({
  opened: null,
  open: () => undefined,
  close: () => undefined,
});

export function EvidenceProvider({ children, fileUrlFor }: { children: ReactNode; fileUrlFor?: EvidenceApi["fileUrlFor"] }) {
  const [opened, setOpened] = useState<Opened | null>(null);
  const open = useCallback((citation: ProvenanceCitation, n: number) => setOpened({ citation, n }), []);
  const close = useCallback(() => setOpened(null), []);
  const value = useMemo(() => ({ opened, open, close, fileUrlFor }), [opened, open, close, fileUrlFor]);
  return <EvidenceContext.Provider value={value}>{children}</EvidenceContext.Provider>;
}

export function useEvidence(): EvidenceApi {
  return useContext(EvidenceContext);
}

const WIDE = "(min-width: 1280px)";
function useWide(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(WIDE);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia(WIDE).matches,
    () => false,
  );
}

/** "ETB 35 billion" also matches "35 billion" and any spacing or line break inside it. */
function figurePattern(numbers: string[]): RegExp | null {
  const variants = new Set<string>();
  for (const raw of numbers) {
    const n = raw.trim();
    if (!n) continue;
    variants.add(n);
    const bare = n.replace(/^(?:[A-Z]{3}|[$€£])\s*/, "");
    if (/\d/.test(bare)) variants.add(bare);
  }
  if (!variants.size) return null;
  const parts = [...variants].sort((a, b) => b.length - a.length).map((v) => v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+"));
  return new RegExp(`(${parts.join("|")})`, "g");
}

const WINDOW = 320;

/**
 * The evidence text in the serif of the document, with each figure the checker
 * matched highlighted. A long passage opens at the first matched figure.
 */
function Excerpt({ text, numbers }: { text: string; numbers: string[] }) {
  const [whole, setWhole] = useState(false);
  const pattern = useMemo(() => figurePattern(numbers), [numbers]);
  const clean = text.replace(/[ \t]+/g, " ").trim();
  let shown = clean;
  let cut = false;
  if (!whole && clean.length > WINDOW * 2) {
    const at = pattern ? clean.search(pattern) : -1;
    const from = at < 0 ? 0 : Math.max(0, at - WINDOW / 2);
    const to = Math.min(clean.length, from + WINDOW * 1.5);
    shown = `${from > 0 ? "…" : ""}${clean.slice(from, to).trim()}${to < clean.length ? "…" : ""}`;
    cut = true;
  }
  const parts = pattern ? shown.split(pattern) : [shown];
  return (
    <div className="space-y-1">
      <blockquote className="rounded-md border border-rule bg-paper p-3 font-serif text-body whitespace-pre-wrap text-ink">
        {parts.map((p, i) =>
          i % 2 === 1 ? (
            <mark key={i} className="rounded-sm bg-highlight-wash px-0.5 text-ink ring-1 ring-highlight-line/60">
              {p}
            </mark>
          ) : (
            <span key={i}>{p}</span>
          ),
        )}
      </blockquote>
      {(cut || whole) && (
        <button type="button" onClick={() => setWhole(!whole)} className="text-caption font-bold text-ink underline underline-offset-2">
          {whole ? "Show less" : "Show the whole passage"}
        </button>
      )}
    </div>
  );
}

const ENGINE_WORDS: Record<string, string> = {
  text_layer: "its text layer",
  docling: "the layout model",
  ocr: "OCR",
  vision: "a vision model",
};

/** The source page of one citation, its box numbered like the mark in the answer, and the evidence beside it. */
export function EvidencePanel({ citation, n, onClose, fileUrl }: { citation: ProvenanceCitation; n: number; onClose: () => void; fileUrl?: string }) {
  const page = citation.page_number ?? 1;
  const [turned, setTurned] = useState<number | null>(null);
  const [ledgerPage, setLedgerPage] = useState<LedgerPage | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);
  const boxes = citationBoxes(citation);
  const shown = turned ?? page;
  const docId = citation.doc_id || undefined;
  const checked = citation.checked_numbers || [];
  const name = displayFileName(citation.document_name);

  // how the cited page was read, from the document's page ledger
  useEffect(() => {
    if (!docId || fileUrl) return;
    let live = true;
    fetchLedger(docId)
      .then((l) => live && setLedgerPage(l.pages.find((p) => p.page === page) || null))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [docId, page, fileUrl]);

  const openInTab = async () => {
    if (fileUrl) {
      window.open(`${fileUrl}#page=${shown}`, "_blank", "noreferrer");
      return;
    }
    if (!docId) return;
    const tab = window.open("", "_blank");
    try {
      const url = await fetchPdfLink(docId);
      // a ten-minute link for this document only; the sign-in token never goes in a URL
      if (tab) tab.location.href = `${url}#page=${shown}`;
      else window.location.href = `${url}#page=${shown}`;
    } catch (e) {
      tab?.close();
      setLinkError((e as Error).message);
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-sheet">
      <div className="flex items-start justify-between gap-2 border-b border-rule px-4 py-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-small font-bold text-ink">
            <span className="rounded-sm bg-highlight px-1.5 text-caption font-bold text-black">{n}</span>
            <span className="truncate" title={name}>
              {name}
            </span>
          </p>
          <p className="text-caption text-graphite">
            Page {page}
            {citation.printed_page && citation.printed_page !== String(page) ? ` (printed page ${citation.printed_page})` : ""}
          </p>
        </div>
        <div className="flex shrink-0 items-center">
          {(docId || fileUrl) && <IconButton icon="open_in_new" label="Open the PDF in a new tab" onClick={openInTab} />}
          <IconButton icon="close" label="Close the evidence" onClick={onClose} />
        </div>
      </div>

      <div className="min-h-0 flex-1">
        {docId || fileUrl ? (
          <PdfPageViewer docId={docId || ""} fileUrl={fileUrl} page={shown} onPageChange={setTurned} boxes={boxes} boxesPage={page} mark={n} />
        ) : (
          <p className="p-6 text-center text-small text-graphite">The PDF of this document is not available.</p>
        )}
      </div>

      <aside className="max-h-[42%] shrink-0 space-y-3 overflow-y-auto border-t border-rule p-4">
        <div className="flex flex-wrap items-center gap-2">
          {checked.length > 0 ? (
            <StatusTag tone="tick" icon="check_circle">
              {checked.length === 1 ? `${checked[0]} matched on this page` : `${checked.length} figures matched on this page`}
            </StatusTag>
          ) : (
            <StatusTag tone="evidence">{boxes.length ? "Cited passage" : "Cited page"}</StatusTag>
          )}
          {turned != null && turned !== page && (
            <button type="button" onClick={() => setTurned(null)} className="text-caption font-bold text-ink underline underline-offset-2">
              Back to page {page}
            </button>
          )}
        </div>
        <p className="text-small text-ink">{boxNote(citation.box_kind, boxes.length)}</p>
        {citation.excerpt && <Excerpt text={citation.excerpt} numbers={checked} />}
        {ledgerPage && (
          <p className="flex items-center gap-1 text-caption text-graphite">
            <Icon name="info" size={14} />
            Page {page} was read by {ENGINE_WORDS[ledgerPage.engine] || ledgerPage.engine.replace("_", " ")},{" "}
            {Math.round(ledgerPage.confidence * 100)}% confidence.
          </p>
        )}
        {linkError && (
          <p role="alert" className="text-caption text-query">
            {linkError}
          </p>
        )}
      </aside>
    </div>
  );
}

/**
 * Where an opened citation shows: docked beside the conversation on wide
 * screens, a dialog on tablets and a full-screen sheet on phones.
 */
export function EvidenceDock() {
  const { opened, close, fileUrlFor } = useEvidence();
  const wide = useWide();
  if (!opened) return null;
  const panel = (
    <EvidencePanel
      key={`${opened.n}-${opened.citation.content_hash || opened.citation.page_number}`}
      citation={opened.citation}
      n={opened.n}
      onClose={close}
      fileUrl={fileUrlFor?.(opened.citation)}
    />
  );
  if (wide) {
    return (
      <section aria-label={`Evidence ${opened.n}`} className="flex w-[44vw] max-w-4xl shrink-0 flex-col border-l border-rule">
        {panel}
      </section>
    );
  }
  return (
    <Modal
      open
      onClose={close}
      title={`Evidence ${opened.n}`}
      hideTitle
      variant="sheet"
      className="flex h-[100dvh] w-full max-w-4xl flex-col overflow-hidden sm:h-[88vh]"
    >
      {panel}
    </Modal>
  );
}
