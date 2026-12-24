"use client";

import Link from "next/link";
import { useRef, useState } from "react";

import Icon from "@/components/ui/Icon";
import { sampleReportFile } from "@/lib/api";
import { displayFileName } from "@/lib/boxes";
import type { DocumentInfo } from "@/lib/types";

interface WelcomeStateProps {
  /** the account's documents; null while they load */
  documents: DocumentInfo[] | null;
  /** attach a document to this chat */
  onPickDocument: (doc: DocumentInfo) => void;
  onUpload: (file: File) => void;
}

const isReady = (d: DocumentInfo) => d.status === "indexed" || d.searchable;

/**
 * The first screen of a new chat is the homepage's: a line in the middle of
 * the sky, the question box under it, and under the box (WelcomeChoices) what
 * to start with.
 */
export function WelcomeTitle({ documents }: Pick<WelcomeStateProps, "documents">) {
  if (documents === null) return null;
  const [title, text] =
    documents.length === 0
      ? ["Hand over the first report.", "Upload a PDF, such as an annual report or audited statements. DocMind reads every page, then answers your questions."]
      : documents.some(isReady)
        ? ["What do you want to know?", "Choose the report you want to ask, or ask all of them at once."]
        : ["Your reports are being read.", "You can ask about each one as soon as it is ready."];
  return (
    <div className="mx-auto max-w-reading px-4 pt-10 pb-8 text-center sm:px-6" id="welcome-state">
      <h2 className="font-display text-display font-semibold">{title}</h2>
      <p className="mx-auto mt-4 max-w-xl text-lead text-ink/85">{text}</p>
    </div>
  );
}

/** Under the question box: the reports to choose from or, with none yet, a way to add one. */
export function WelcomeChoices({ documents, onPickDocument, onUpload }: WelcomeStateProps) {
  const input = useRef<HTMLInputElement>(null);
  const [sampleError, setSampleError] = useState<string | null>(null);
  const [loadingSample, setLoadingSample] = useState(false);

  if (documents === null) return null;

  const useSample = async () => {
    setSampleError(null);
    setLoadingSample(true);
    try {
      onUpload(await sampleReportFile());
    } catch (e) {
      setSampleError((e as Error).message);
    } finally {
      setLoadingSample(false);
    }
  };

  if (documents.length === 0) {
    return (
      <div className="px-4 pt-4 pb-10 sm:px-6">
        <input
          ref={input}
          type="file"
          accept=".pdf,application/pdf"
          className="hidden"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onUpload(file);
            e.target.value = "";
          }}
        />
        <div className="flex flex-wrap justify-center gap-2.5">
          <button type="button" onClick={() => input.current?.click()} className="suggestion">
            <Icon name="upload_file" size={18} />
            Upload a report
          </button>
          <button type="button" onClick={useSample} disabled={loadingSample} className="suggestion">
            <Icon name="description" size={18} />
            {loadingSample ? "Loading the sample…" : "Use a four-page sample report"}
          </button>
          <Link href="/demo" className="suggestion">
            See the demo
          </Link>
        </div>
        {sampleError && (
          <p role="alert" className="mx-auto mt-4 w-fit rounded-md bg-query-wash px-4 py-2 text-small text-query">
            {sampleError}
          </p>
        )}
      </div>
    );
  }

  return (
    <ul aria-label="Your reports" className="mx-auto flex max-w-4xl flex-wrap justify-center gap-2.5 px-4 pt-4 pb-10 sm:px-6">
      {documents
        .filter(isReady)
        .slice(0, 6)
        .map((d) => (
          <li key={d.document_id} className="max-w-full">
            <button type="button" onClick={() => onPickDocument(d)} className="suggestion">
              <Icon name="description" size={18} className="shrink-0" />
              <span className="max-w-72 truncate">{displayFileName(d.file_name)}</span>
            </button>
          </li>
        ))}
    </ul>
  );
}
