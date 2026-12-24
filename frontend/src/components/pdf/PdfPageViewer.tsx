"use client";

// Client only: load with next/dynamic and { ssr: false } (PDF.js needs the browser).
import { useEffect, useMemo, useRef, useState } from "react";

import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/TextLayer.css";
import "react-pdf/dist/Page/AnnotationLayer.css";

import { documentPdfSource } from "@/lib/api";
import type { PageBox } from "@/lib/types";
import { EvidenceBox } from "@/components/ui/Evidence";
import Icon from "@/components/ui/Icon";

// The worker must be set in the module that renders <Document> (react-pdf README).
pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();

export interface PdfPageViewerProps {
  docId: string;
  page: number;
  onPageChange: (page: number) => void;
  /** boxes for the page in `boxesPage`, PDF points from the top-left corner */
  boxes?: PageBox[];
  boxesPage?: number;
  onPageCount?: (n: number) => void;
  /** a public file to show instead of the account's document (the demo) */
  fileUrl?: string;
  /** the citation's number, shown in the page margin beside its first box */
  mark?: number;
}

/**
 * Pixels between a figure and its box: the frame must not touch the digits, nor the next
 * row's when a wide page is drawn small.
 */
const air = (height: number) => Math.min(5, Math.max(2, 0.45 * height));

/**
 * One PDF page with the cited regions drawn on it. The file is fetched once
 * (with the sign-in header, never a token in the URL); turning pages only
 * renders another page of the loaded document.
 */
export default function PdfPageViewer({ docId, page, onPageChange, boxes = [], boxesPage, onPageCount, fileUrl, mark }: PdfPageViewerProps) {
  const holder = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [pages, setPages] = useState(0);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // the same object for the whole life of the document, or react-pdf reloads it
  const file = useMemo(() => (fileUrl ? { url: fileUrl } : documentPdfSource(docId)), [docId, fileUrl]);

  useEffect(() => {
    const el = holder.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(280, Math.floor(entry.contentRect.width) - 24)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const shown = boxesPage == null || boxesPage === page ? boxes : [];
  const scale = size ? width / size.w : 1;

  // bring the first box into view once the page is drawn: after each render in
  // the first two seconds on a page, since the page is drawn again when the
  // pane settles to its width. Only this pane scrolls, never the conversation.
  const scrollUntil = useRef(0);
  useEffect(() => {
    scrollUntil.current = Date.now() + 2000;
  }, [page, shown.length]);
  const centreBox = () => {
    const el = holder.current;
    const box = el?.querySelector<HTMLElement>("[data-evidence-box]");
    if (!el || !box || Date.now() > scrollUntil.current) return;
    const top = box.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop;
    el.scrollTo({ top: Math.max(0, top - el.clientHeight / 2 + box.offsetHeight / 2) });
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex items-center justify-center gap-2 py-2 border-b border-rule shrink-0">
        <button
          type="button"
          aria-label="Previous page"
          disabled={page <= 1}
          onClick={() => onPageChange(Math.max(1, page - 1))}
          className="p-1 rounded-sm hover:bg-well disabled:opacity-30"
        >
          <Icon name="chevron_left" size={16} />
        </button>
        <label className="text-caption text-graphite flex items-center gap-1">
          Page
          <input
            type="number"
            min={1}
            max={pages || undefined}
            value={page}
            onChange={(e) => {
              const n = parseInt(e.target.value, 10);
              if (n >= 1 && (!pages || n <= pages)) onPageChange(n);
            }}
            className="w-14 px-1 py-0.5 rounded-sm border border-line bg-transparent text-center"
            aria-label="Page number"
          />
          {pages ? `of ${pages}` : ""}
        </label>
        <button
          type="button"
          aria-label="Next page"
          disabled={pages > 0 && page >= pages}
          onClick={() => onPageChange(pages ? Math.min(pages, page + 1) : page + 1)}
          className="p-1 rounded-sm hover:bg-well disabled:opacity-30"
        >
          <Icon name="chevron_right" size={16} />
        </button>
      </div>

      <div ref={holder} tabIndex={0} role="region" aria-label={`Page ${page}`} className="flex-1 overflow-auto bg-well p-3">
        {error ? (
          <p role="alert" className="text-small text-query p-4 text-center">
            {error}
          </p>
        ) : (
          <Document
            file={file}
            onLoadSuccess={(pdf) => {
              setPages(pdf.numPages);
              setError(null);
              onPageCount?.(pdf.numPages);
            }}
            onLoadError={(e) => setError(`The PDF could not be opened: ${e.message}`)}
            loading={<p className="text-small text-graphite p-4 text-center">Loading the PDF…</p>}
          >
            {/* the page is paper in both themes; .document-page keeps its evidence colours light */}
            <div className="relative mx-auto document-page bg-white" style={{ width }}>
              <Page
                pageNumber={page}
                width={width}
                onLoadSuccess={(p) => setSize({ w: p.originalWidth, h: p.originalHeight })}
                onRenderSuccess={centreBox}
                loading={<div style={{ width, height: width * 1.3 }} className="bg-white animate-pulse" />}
              />
              {size &&
                shown.map((b, i) => {
                  const gap = air((b.bottom - b.top) * scale);
                  return (
                    <EvidenceBox
                      key={i}
                      n={i === 0 ? mark : undefined}
                      markLeft={2 - (b.x0 * scale - gap)}
                      tone={b.tone === "secondary" ? "secondary" : "primary"}
                      label={b.label}
                      draw
                      style={{
                        left: b.x0 * scale - gap,
                        top: b.top * scale - gap,
                        width: (b.x1 - b.x0) * scale + 2 * gap,
                        height: (b.bottom - b.top) * scale + 2 * gap,
                      }}
                    />
                  );
                })}
            </div>
          </Document>
        )}
      </div>
    </div>
  );
}
