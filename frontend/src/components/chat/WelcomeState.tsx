"use client";

import { useRef } from "react";

import { displayFileName } from "@/lib/boxes";
import type { DocumentInfo } from "@/lib/types";
import Icon from "@/components/ui/Icon";

interface WelcomeStateProps {
  /** the account's documents; null while they load */
  documents: DocumentInfo[] | null;
  /** attach a document to this chat */
  onPickDocument: (doc: DocumentInfo) => void;
  onUpload: (file: File) => void;
}

/**
 * The empty chat. With no document yet it asks for one (questions would have
 * nothing to search); with documents it offers them, so the first question
 * has something to answer from.
 */
export default function WelcomeState({ documents, onPickDocument, onUpload }: WelcomeStateProps) {
  const input = useRef<HTMLInputElement>(null);
  const ready = (documents || []).filter((d) => d.status === "indexed" || d.searchable);

  if (documents === null) {
    return <div className="mb-12 h-24" aria-hidden="true" />;
  }

  if (documents.length === 0) {
    return (
      <section className="mb-12 max-w-[60ch]" aria-labelledby="welcome-title" id="welcome-state">
        <h2 id="welcome-title" className="text-heading sm:text-display font-bold text-ink mb-4">
          Start with a document
        </h2>
        <p className="text-ink mb-6 leading-relaxed">
          Upload a PDF, such as an annual report or audited statements. DocMind reads every page, then answers your
          questions and boxes each figure it cites on the page that prints it.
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
        <button
          type="button"
          onClick={() => input.current?.click()}
          className="inline-flex items-center gap-2 bg-ink text-on-ink px-6 py-2 rounded-md font-bold hover:opacity-90"
        >
          <Icon name="upload_file" />
          Upload a PDF
        </button>
      </section>
    );
  }

  return (
    <section className="mb-12" aria-labelledby="welcome-title" id="welcome-state">
      <h2 id="welcome-title" className="text-heading sm:text-display font-bold text-ink mb-4">
        What would you like to verify today?
      </h2>
      {ready.length > 0 ? (
        <>
          <p className="text-ink mb-4">Choose a document to ask about, then type your question.</p>
          <ul className="flex flex-wrap gap-2">
            {ready.slice(0, 6).map((d) => (
              <li key={d.document_id}>
                <button
                  type="button"
                  onClick={() => onPickDocument(d)}
                  className="flex items-center gap-1 px-4 py-2 border border-line bg-sheet rounded-full text-small text-ink hover:border-ink hover:text-ink transition-colors max-w-[22rem]"
                >
                  <Icon name="description" size={18} className="shrink-0" />
                  <span className="truncate">{displayFileName(d.file_name)}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="text-small text-graphite mt-4">Or turn on Federated to search all your documents at once.</p>
        </>
      ) : (
        <p className="text-ink">Your documents are still being read. They can be asked about once ready.</p>
      )}
    </section>
  );
}
