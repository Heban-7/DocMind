"use client";

import { useCallback, useState, useRef } from "react";

interface FileDropzoneProps {
  onUpload: (file: File) => void;
  uploadState: string;
}

/** Upload by drag and drop, click, or keyboard (it is a real button). */
export default function FileDropzone({ onUpload, uploadState }: FileDropzoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const busy = uploadState === "uploading" || uploadState === "processing";

  const take = useCallback(
    (file: File | undefined) => {
      if (!file) return;
      const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
      if (!isPdf) {
        setRefused(`${file.name} is not a PDF. Only PDF files can be uploaded.`);
        return;
      }
      setRefused(null);
      onUpload(file);
    },
    [onUpload]
  );

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,application/pdf"
        className="hidden"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          take(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          take(e.dataTransfer.files[0]);
        }}
        className={`w-full border-2 border-dashed rounded-xl p-md text-center transition-all cursor-pointer disabled:cursor-progress ${
          isDragging
            ? "border-primary bg-primary/10"
            : "border-slate-400 dark:border-slate-600 hover:border-primary hover:bg-surface-container-high/50"
        }`}
      >
        {uploadState === "idle" && (
          <>
            <span aria-hidden="true" className="material-symbols-outlined text-slate-600 dark:text-slate-400 text-[26px] mb-xs block">
              upload_file
            </span>
            <span className="block font-body-sm text-sm font-bold text-slate-800 dark:text-slate-100">Upload a PDF</span>
            <span className="block font-body-sm text-xs text-slate-600 dark:text-slate-400">Drag and drop, or choose a file</span>
          </>
        )}

        {busy && (
          <>
            <span aria-hidden="true" className="material-symbols-outlined text-primary text-[26px] mb-xs block animate-spin">
              progress_activity
            </span>
            <span className="block font-body-sm text-sm font-bold text-primary">
              {uploadState === "uploading" ? "Uploading…" : "Reading the PDF…"}
            </span>
          </>
        )}

        {uploadState === "indexed" && (
          <>
            <span aria-hidden="true" className="material-symbols-outlined text-emerald-700 dark:text-emerald-400 text-[26px] mb-xs block">
              add_circle
            </span>
            <span className="block font-body-sm text-sm font-bold text-slate-800 dark:text-slate-100">Upload another PDF</span>
          </>
        )}

        {uploadState === "error" && (
          <>
            <span aria-hidden="true" className="material-symbols-outlined text-red-700 dark:text-red-300 text-[26px] mb-xs block">
              error
            </span>
            <span className="block font-body-sm text-sm font-bold text-red-700 dark:text-red-300">Upload failed. Try again</span>
            <span className="block font-body-sm text-xs text-slate-600 dark:text-slate-400">The reason is shown at the top of the chat</span>
          </>
        )}
      </button>
      {refused && (
        <p role="alert" className="mt-2 text-xs text-red-700 dark:text-red-300">
          {refused}
        </p>
      )}
    </div>
  );
}
