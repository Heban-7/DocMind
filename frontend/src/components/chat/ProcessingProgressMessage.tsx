"use client";

import Button from "@/components/ui/Button";
import Icon from "@/components/ui/Icon";
import StatusTag from "@/components/ui/StatusTag";
import type { ThreadUpload } from "@/context/UploadContext";
import { displayFileName } from "@/lib/boxes";

interface ProcessingProgressMessageProps {
  upload: ThreadUpload;
  onRetry?: () => void;
}

const STEPS = ["Upload", "Wait for a reader", "Read every page", "Index for search"];

/**
 * The one place an upload shows its progress: a bar that follows the pages the
 * server has read, the step it is on, and on failure the reason and a retry.
 */
export default function ProcessingProgressMessage({ upload, onRetry }: ProcessingProgressMessageProps) {
  const { state, stage, fileName, file, progress: done, label, searchable, error } = upload;
  const failed = state === "error";
  const pct = state === "uploading" ? 5 : state === "processing" ? Math.round(5 + 95 * done) : state === "indexed" ? 100 : 0;
  const step = state === "uploading" ? 0 : state === "indexed" ? 4 : stage === "indexing" ? 3 : stage === "reading" || stage === "layout" ? 2 : 1;
  const name = displayFileName(fileName);
  const now = failed ? `${name} could not be read.` : state === "indexed" ? `${name} is ready.` : label;

  return (
    <section aria-label={`Reading ${name}`} className="panel mb-6 rounded-xl p-5 sm:p-6">
      <p className="sr-only" role="status">
        {now}
      </p>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="truncate text-title font-semibold text-ink" title={name}>
            {name}
          </h2>
          <p className="text-caption text-graphite">
            {file ? `${(file.size / (1024 * 1024)).toFixed(2)} MB, ` : ""}
            {failed ? "Not read" : state === "indexed" ? "Ready for questions" : label}
          </p>
        </div>
        {failed ? (
          <StatusTag tone="query" icon="error">
            Failed
          </StatusTag>
        ) : state === "indexed" ? (
          <StatusTag tone="tick" icon="check_circle">
            Ready
          </StatusTag>
        ) : (
          <StatusTag icon="progress_activity">{pct}%</StatusTag>
        )}
      </div>

      {!failed && (
        <div
          role="progressbar"
          aria-label={`Reading ${name}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          className="mt-3 h-1.5 overflow-hidden rounded-full bg-well"
        >
          <div className="h-full bg-action transition-[width] duration-500" style={{ width: `${pct}%` }} />
        </div>
      )}

      {failed ? (
        <div className="mt-3 space-y-2">
          <p className="text-small text-query">{error || "The document could not be processed."}</p>
          {onRetry && (
            <Button size="sm" variant="secondary" icon="upload_file" onClick={onRetry}>
              Try again
            </Button>
          )}
        </div>
      ) : (
        <ol className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-caption">
          {STEPS.map((label, i) => {
            const state = i < step ? "done" : i === step ? "now" : "next";
            return (
              <li key={label} className={`flex items-center gap-1 ${state === "next" ? "text-graphite" : "text-ink"} ${state === "now" ? "font-bold" : ""}`}>
                <Icon name={state === "done" ? "check" : state === "now" ? "progress_activity" : "chevron_right"} size={14} className={state === "now" ? "animate-spin" : state === "done" ? "text-tick" : ""} />
                {label}
              </li>
            );
          })}
        </ol>
      )}
      {state === "processing" && searchable && (
        <p className="mt-3 text-small text-ink">
          You can already ask about it. Until every page is read, figures in tables and scans may be missing from the answers.
        </p>
      )}
    </section>
  );
}
