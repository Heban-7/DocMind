"use client";

import { useRef } from "react";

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
 * The empty chat. With no document yet it asks for one (questions would have
 * nothing to search); with documents it offers them, so the first question
 * has something to answer from.
 */
export default function WelcomeState({ documents, onPickDocument, onUpload }: WelcomeStateProps) {
  const input = useRef<HTMLInputElement>(null);
  const ready = (documents || []).filter((d) => d.status === "indexed" || d.searchable);

  if (documents === null) {
    return <div className="mb-xl h-24" aria-hidden="true" />;
  }

  if (documents.length === 0) {
    return (
      <section className="mb-xl max-w-[60ch]" aria-labelledby="welcome-title" id="welcome-state">
        <h2 id="welcome-title" className="font-display text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white mb-md">
          Start with a document
        </h2>
        <p className="text-slate-700 dark:text-slate-300 mb-lg leading-relaxed">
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
          className="inline-flex items-center gap-sm bg-primary text-on-primary px-lg py-sm rounded-lg font-bold hover:opacity-90"
        >
          <span aria-hidden="true" className="material-symbols-outlined text-[20px]">upload_file</span>
          Upload a PDF
        </button>
      </section>
    );
  }

  return (
    <section className="mb-xl" aria-labelledby="welcome-title" id="welcome-state">
      <h2 id="welcome-title" className="font-display text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white mb-md">
        What would you like to verify today?
      </h2>
      {ready.length > 0 ? (
        <>
          <p className="text-slate-700 dark:text-slate-300 mb-md">Choose a document to ask about, then type your question.</p>
          <ul className="flex flex-wrap gap-sm">
            {ready.slice(0, 6).map((d) => (
              <li key={d.document_id}>
                <button
                  type="button"
                  onClick={() => onPickDocument(d)}
                  className="flex items-center gap-xs px-4 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/60 rounded-full font-label-md text-sm text-slate-800 dark:text-slate-200 hover:border-primary hover:text-primary transition-colors shadow-sm max-w-[22rem]"
                >
                  <span aria-hidden="true" className="material-symbols-outlined text-[18px] shrink-0">description</span>
                  <span className="truncate">{displayFileName(d.file_name)}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-md">Or turn on Federated to search all your documents at once.</p>
        </>
      ) : (
        <p className="text-slate-700 dark:text-slate-300">Your documents are still being read. They can be asked about once ready.</p>
      )}
    </section>
  );
}
