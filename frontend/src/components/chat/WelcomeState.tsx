"use client";

import Link from "next/link";
import { useRef, useState } from "react";

import Button from "@/components/ui/Button";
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

/**
 * The empty chat. With no report yet it offers two ways in: upload one, or try
 * the sample. With reports it offers them, so the first question has something
 * to answer from.
 */
export default function WelcomeState({ documents, onPickDocument, onUpload }: WelcomeStateProps) {
  const input = useRef<HTMLInputElement>(null);
  const [sampleError, setSampleError] = useState<string | null>(null);
  const [loadingSample, setLoadingSample] = useState(false);
  const ready = (documents || []).filter((d) => d.status === "indexed" || d.searchable);

  if (documents === null) {
    return <div className="mb-12 h-24" aria-hidden="true" />;
  }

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
      <section className="mb-12 max-w-prose" aria-labelledby="welcome-title" id="welcome-state">
        <h2 id="welcome-title" className="mb-3 text-heading font-bold text-ink">
          Start with a report
        </h2>
        <p className="mb-6 text-ink">
          Upload a PDF, such as an annual report or audited statements. DocMind reads every page, then answers your questions and boxes each figure it
          cites on the page that prints it.
        </p>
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
        <div className="flex flex-wrap gap-3">
          <Button icon="upload_file" onClick={() => input.current?.click()}>
            Upload a report
          </Button>
          <Button variant="secondary" icon="description" onClick={useSample} disabled={loadingSample}>
            {loadingSample ? "Loading the sample…" : "Use a sample report"}
          </Button>
        </div>
        <p className="mt-3 text-small text-graphite">
          The sample is a four-page annual report of a fictional company. Reading it takes under a minute.{" "}
          <Link href="/demo" className="font-bold text-ink underline underline-offset-2">
            See answers already given about it
          </Link>
          .
        </p>
        {sampleError && (
          <p role="alert" className="mt-3 text-small text-query">
            {sampleError}
          </p>
        )}
      </section>
    );
  }

  return (
    <section className="mb-12" aria-labelledby="welcome-title" id="welcome-state">
      <h2 id="welcome-title" className="mb-3 text-heading font-bold text-ink">
        Which report is this about?
      </h2>
      {ready.length > 0 ? (
        <>
          <p className="mb-4 text-ink">Choose a report, then ask your question.</p>
          <ul className="flex flex-wrap gap-2">
            {ready.slice(0, 6).map((d) => (
              <li key={d.document_id}>
                <button
                  type="button"
                  onClick={() => onPickDocument(d)}
                  className="flex max-w-88 items-center gap-2 rounded-md border border-line bg-sheet px-3 py-2 text-small text-ink hover:border-ink"
                >
                  <Icon name="description" size={18} className="shrink-0 text-graphite" />
                  <span className="truncate">{displayFileName(d.file_name)}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-small text-graphite">Or choose All reports under the question box to search every report at once.</p>
        </>
      ) : (
        <p className="text-ink">Your reports are still being read. You can ask about each one once it is ready.</p>
      )}
    </section>
  );
}
