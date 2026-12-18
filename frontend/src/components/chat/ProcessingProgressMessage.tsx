"use client";

import { displayFileName } from "@/lib/boxes";
import Icon from "@/components/ui/Icon";

interface ProcessingProgressMessageProps {
  fileName: string;
  fileSizeMb?: string | null;
  uploadState: "idle" | "uploading" | "processing" | "indexed" | "error";
  strategyTier?: string;
  /** Real progress from the server (0-1) and a label such as "Reading page 4 of 20". */
  progress?: number;
  progressLabel?: string;
  onComplete?: () => void;
}

export default function ProcessingProgressMessage({
  fileName,
  fileSizeMb,
  uploadState,
  strategyTier,
  progress,
  progressLabel,
}: ProcessingProgressMessageProps) {
  // real page progress from the server, not a timer
  const done = progress ?? 0;
  let progressPercent = 15;
  let currentStep = 1;
  if (uploadState === "uploading") {
    progressPercent = 25;
    currentStep = 1;
  } else if (uploadState === "processing") {
    progressPercent = Math.round(30 + 65 * done);
    currentStep = done >= 1 ? 4 : done > 0 ? 3 : 2;
  } else if (uploadState === "indexed") {
    progressPercent = 100;
    currentStep = 4;
  } else if (uploadState === "error") {
    progressPercent = 0;
  }

  // SVG Circular Ring calculation
  const radius = 28;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (progressPercent / 100) * circumference;

  const steps = [
    { id: 1, label: "Uploading & Validating PDF File" },
    { id: 2, label: "Queued for the reader" },
    { id: 3, label: progressLabel && uploadState === "processing" ? progressLabel : "Reading pages: text, tables and scans" },
    { id: 4, label: "Indexing for search (Postgres + pgvector)" },
  ];

  // one short line for screen readers as the stage changes (not every percent)
  const spoken =
    uploadState === "indexed"
      ? `${displayFileName(fileName)} is ready for questions.`
      : uploadState === "error"
        ? `${displayFileName(fileName)} could not be read.`
        : steps[Math.max(0, currentStep - 1)].label;

  return (
    <div className="w-full max-w-reading my-4">
      <p className="sr-only" role="status">
        {spoken}
      </p>
      <div className="bg-sheet border border-rule rounded-md p-4 flex flex-col md:flex-row items-start md:items-center gap-4 relative overflow-hidden">
        {/* Circular Progress Ring around PDF Icon */}
        <div className="relative w-20 h-20 flex items-center justify-center shrink-0 mx-auto md:mx-0">
          <svg className="w-20 h-20 -rotate-90" viewBox="0 0 70 70">
            {/* Background Track Circle */}
            <circle
              cx="35"
              cy="35"
              r={radius}
              className="stroke-well"
              strokeWidth="5"
              fill="transparent"
            />
            {/* Animated Progress Circle */}
            <circle
              cx="35"
              cy="35"
              r={radius}
              className="stroke-ink transition-all duration-500 ease-out"
              strokeWidth="5"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              fill="transparent"
            />
          </svg>

          {/* Center PDF Icon */}
          <div className="absolute inset-0 flex flex-col items-center justify-center text-ink">
            <Icon name="description" size={22} />
            <span className="text-caption font-bold text-ink">
              {progressPercent}%
            </span>
          </div>
        </div>

        {/* Details & Pipeline Checklist */}
        <div className="flex-1 w-full space-y-1">
          {/* File Header */}
          <div className="flex items-center justify-between">
            <div className="truncate max-w-70 sm:max-w-100">
              <h4 className="text-small font-bold text-ink truncate">
                {displayFileName(fileName)}
              </h4>
              <p className="text-caption text-graphite">
                {fileSizeMb ? `${fileSizeMb} MB` : "Document Ingestion"}
                {strategyTier ? ` • Tier: ${strategyTier}` : ""}
              </p>
            </div>

            {/* Status Badge */}
            <div>
              {uploadState === "indexed" ? (
                <span className="px-2.5 py-1 rounded-full text-caption font-bold bg-tick-wash text-tick border border-tick/40 flex items-center gap-1">
                  <Icon name="check_circle" size={14} />
                  <span>Indexed</span>
                </span>
              ) : uploadState === "error" ? (
                <span className="px-2.5 py-1 rounded-full text-caption font-bold bg-query-wash text-query border border-query/40 flex items-center gap-1">
                  <Icon name="error" size={14} />
                  <span>Failed</span>
                </span>
              ) : (
                <span className="px-2.5 py-1 rounded-full text-caption font-bold bg-ink/8 text-ink border border-ink/30 flex items-center gap-1 animate-pulse">
                  <Icon name="progress_activity" size={14} className="animate-spin" />
                  <span>Processing</span>
                </span>
              )}
            </div>
          </div>

          {/* Progress Steps List */}
          <div className="space-y-1 pt-1 border-t border-rule">
            {steps.map((step) => {
              const isDone = currentStep > step.id || uploadState === "indexed";
              const isCurrent = currentStep === step.id && uploadState !== "indexed";

              return (
                <div key={step.id} className="flex items-center gap-1 text-caption">
                  <span
                    aria-hidden="true"
                    className={`w-4 h-4 rounded-full flex items-center justify-center text-caption font-bold ${
                      isDone
                        ? "bg-tick text-on-ink"
                        : isCurrent
                        ? "bg-ink text-on-ink animate-pulse"
                        : "bg-well text-graphite"
                    }`}
                  >
                    {isDone ? "✓" : step.id}
                  </span>
                  <span
                    className={` ${
                      isDone
                        ? "text-ink font-medium"
                        : isCurrent
                        ? "text-ink font-bold"
                        : "text-graphite"
                    }`}
                  >
                    {step.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
