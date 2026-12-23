"use client";

import Button from "@/components/ui/Button";
import Icon from "@/components/ui/Icon";
import StatusTag from "@/components/ui/StatusTag";
import { displayFileName } from "@/lib/boxes";

interface ProcessingProgressMessageProps {
  fileName: string;
  fileSizeMb?: string | null;
  uploadState: "idle" | "uploading" | "processing" | "indexed" | "error";
  /** real progress from the server (0-1) and a label such as "Reading page 4 of 20" */
  progress?: number;
  progressLabel?: string;
  /** why it failed, in the server's words */
  error?: string | null;
  onRetry?: () => void;
}

const STEPS = ["Upload", "Wait for a reader", "Read every page", "Index for search"];

/**
 * The one place an upload shows its progress: a bar that follows the pages the
 * server has read, the step it is on, and on failure the reason and a retry.
 */
export default function ProcessingProgressMessage({
  fileName,
  fileSizeMb,
  uploadState,
  progress,
  progressLabel,
  error,
  onRetry,
}: ProcessingProgressMessageProps) {
  const done = progress ?? 0;
  const failed = uploadState === "error";
  const pct =
    uploadState === "uploading" ? 5 : uploadState === "processing" ? Math.round(10 + 85 * done) : uploadState === "indexed" ? 100 : 0;
  const step = uploadState === "uploading" ? 0 : uploadState === "indexed" ? 4 : done >= 1 ? 3 : done > 0 ? 2 : 1;
  const name = displayFileName(fileName);
  const now = failed ? `${name} could not be read.` : uploadState === "indexed" ? `${name} is ready.` : progressLabel || STEPS[Math.min(step, 3)];

  return (
    <section aria-label={`Reading ${name}`} className="mb-6 rounded-md border border-rule bg-sheet p-4">
      <p className="sr-only" role="status">
        {now}
      </p>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="truncate text-small font-bold text-ink" title={name}>
            {name}
          </h2>
          <p className="text-caption text-graphite">
            {fileSizeMb ? `${fileSizeMb} MB, ` : ""}
            {failed ? "Not read" : uploadState === "indexed" ? "Ready for questions" : progressLabel || "Starting"}
          </p>
        </div>
        {failed ? (
          <StatusTag tone="query" icon="error">
            Failed
          </StatusTag>
        ) : uploadState === "indexed" ? (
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
          <div className="h-full bg-brand transition-[width] duration-500" style={{ width: `${pct}%` }} />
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
    </section>
  );
}
