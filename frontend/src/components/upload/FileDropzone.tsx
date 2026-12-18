"use client";

import { useCallback, useState, useRef } from "react";
import Icon from "@/components/ui/Icon";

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
        className={`w-full border-2 border-dashed rounded-md p-4 text-center transition-all cursor-pointer disabled:cursor-progress ${
          isDragging
            ? "border-ink bg-ink/8"
            : "border-line hover:border-ink hover:bg-well"
        }`}
      >
        {uploadState === "idle" && (
          <>
            <Icon name="upload_file" size={24} className="text-graphite mb-1 block" />
            <span className="block text-small font-bold text-ink">Upload a PDF</span>
            <span className="block text-caption text-graphite">Drag and drop, or choose a file</span>
          </>
        )}

        {busy && (
          <>
            <Icon name="progress_activity" size={24} className="text-ink mb-1 block animate-spin" />
            <span className="block text-small font-bold text-ink">
              {uploadState === "uploading" ? "Uploading…" : "Reading the PDF…"}
            </span>
          </>
        )}

        {uploadState === "indexed" && (
          <>
            <Icon name="add_circle" size={24} className="text-tick mb-1 block" />
            <span className="block text-small font-bold text-ink">Upload another PDF</span>
          </>
        )}

        {uploadState === "error" && (
          <>
            <Icon name="error" size={24} className="text-query mb-1 block" />
            <span className="block text-small font-bold text-query">Upload failed. Try again</span>
            <span className="block text-caption text-graphite">The reason is shown at the top of the chat</span>
          </>
        )}
      </button>
      {refused && (
        <p role="alert" className="mt-2 text-caption text-query">
          {refused}
        </p>
      )}
    </div>
  );
}
