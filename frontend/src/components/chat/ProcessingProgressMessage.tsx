"use client";

import { displayFileName } from "@/lib/boxes";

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
    <div className="w-full max-w-[800px] my-md fade-in">
      <p className="sr-only" role="status">
        {spoken}
      </p>
      <div className="bg-surface-container-lowest dark:bg-[#0c1021] border border-outline-variant/30 dark:border-slate-800/80 rounded-2xl p-md shadow-md glass-card flex flex-col md:flex-row items-start md:items-center gap-md relative overflow-hidden">
        {/* Circular Progress Ring around PDF Icon */}
        <div className="relative w-20 h-20 flex items-center justify-center shrink-0 mx-auto md:mx-0">
          <svg className="w-20 h-20 -rotate-90" viewBox="0 0 70 70">
            {/* Background Track Circle */}
            <circle
              cx="35"
              cy="35"
              r={radius}
              className="stroke-surface-container-high dark:stroke-slate-800"
              strokeWidth="5"
              fill="transparent"
            />
            {/* Animated Progress Circle */}
            <circle
              cx="35"
              cy="35"
              r={radius}
              className="stroke-primary transition-all duration-500 ease-out"
              strokeWidth="5"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              fill="transparent"
            />
          </svg>

          {/* Center PDF Icon */}
          <div className="absolute inset-0 flex flex-col items-center justify-center text-primary">
            <span aria-hidden="true" className="material-symbols-outlined text-[24px]">description</span>
            <span className="font-label-md text-[11px] font-bold text-on-surface">
              {progressPercent}%
            </span>
          </div>
        </div>

        {/* Details & Pipeline Checklist */}
        <div className="flex-1 w-full space-y-xs">
          {/* File Header */}
          <div className="flex items-center justify-between">
            <div className="truncate max-w-[280px] sm:max-w-[400px]">
              <h4 className="font-headline-md text-sm font-bold text-on-surface truncate">
                {displayFileName(fileName)}
              </h4>
              <p className="font-body-sm text-xs text-on-surface-variant">
                {fileSizeMb ? `${fileSizeMb} MB` : "Document Ingestion"}
                {strategyTier ? ` • Tier: ${strategyTier}` : ""}
              </p>
            </div>

            {/* Status Badge */}
            <div>
              {uploadState === "indexed" ? (
                <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border border-emerald-600/40 flex items-center gap-1">
                  <span aria-hidden="true" className="material-symbols-outlined text-[14px]">check_circle</span>
                  <span>Indexed</span>
                </span>
              ) : uploadState === "error" ? (
                <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-red-500/10 text-red-700 dark:text-red-300 border border-red-500/40 flex items-center gap-1">
                  <span aria-hidden="true" className="material-symbols-outlined text-[14px]">error</span>
                  <span>Failed</span>
                </span>
              ) : (
                <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-primary/10 text-primary border border-primary/30 flex items-center gap-1 animate-pulse">
                  <span aria-hidden="true" className="material-symbols-outlined text-[14px] animate-spin">
                    progress_activity
                  </span>
                  <span>Processing</span>
                </span>
              )}
            </div>
          </div>

          {/* Progress Steps List */}
          <div className="space-y-1 pt-xs border-t border-outline-variant/20">
            {steps.map((step) => {
              const isDone = currentStep > step.id || uploadState === "indexed";
              const isCurrent = currentStep === step.id && uploadState !== "indexed";

              return (
                <div key={step.id} className="flex items-center gap-xs text-xs">
                  <span
                    aria-hidden="true"
                    className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold ${
                      isDone
                        ? "bg-emerald-700 text-white"
                        : isCurrent
                        ? "bg-primary text-on-primary animate-pulse"
                        : "bg-surface-container text-on-surface-variant"
                    }`}
                  >
                    {isDone ? "✓" : step.id}
                  </span>
                  <span
                    className={`font-body-sm ${
                      isDone
                        ? "text-on-surface font-medium"
                        : isCurrent
                        ? "text-primary font-bold"
                        : "text-on-surface-variant"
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
