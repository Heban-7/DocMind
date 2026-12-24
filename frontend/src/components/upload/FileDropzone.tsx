"use client";

import { useCallback, useState, useRef } from "react";
import Icon from "@/components/ui/Icon";

interface FileDropzoneProps {
  onUpload: (file: File) => void;
  uploadState: string;
  /** one line, for the rail: progress itself is shown once, in the chat */
  compact?: boolean;
}

/** Upload by drag and drop, click, or keyboard (it is a real button). */
export default function FileDropzone({ onUpload, uploadState, compact = false }: FileDropzoneProps) {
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
        className={`w-full rounded-lg border border-dashed text-ink transition-colors disabled:cursor-progress disabled:opacity-60 ${
          compact ? "flex items-center gap-3 px-3.5 py-2.5 text-left" : "p-4 text-center"
        } ${isDragging ? "border-brand bg-brand-wash" : "border-line hover:border-brand hover:bg-line/15"}`}
      >
        <Icon name="upload_file" size={compact ? 18 : 24} className={`text-graphite ${compact ? "" : "mx-auto mb-1"}`} />
        <span className={compact ? "min-w-0" : "block"}>
          <span className="block text-small font-bold">{busy ? "Uploading…" : "Upload a PDF"}</span>
          <span className="block text-caption text-graphite">{busy ? "Progress is shown in the chat" : "Drag and drop, or choose a file"}</span>
        </span>
      </button>
      {refused && (
        <p role="alert" className="mt-2 text-caption text-query">
          {refused}
        </p>
      )}
    </div>
  );
}
