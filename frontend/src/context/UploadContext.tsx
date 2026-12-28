"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

import { useAuth } from "@/context/AuthContext";
import { fetchDocumentStatus, isPassing, uploadDocument } from "@/lib/api";
import type { DocumentInfo, UploadedDocument, UploadResponse, UploadState } from "@/lib/types";

const LOCAL_STORAGE_KEY_PREFIX = "docmind_thread_docs_";
const POLL_MS = 1500;
const LONGEST_MS = 60 * 60 * 1000;

/** A report on its way into one chat: from the upload until every page is read. */
export interface ThreadUpload {
  state: UploadState;
  fileName: string;
  /** the chosen file, for the retry; absent when the page was reloaded meanwhile */
  file?: File;
  /** real progress reported by the server while the document is read (0-1); only grows */
  progress: number;
  /** what the server is doing: queued, reading (a first look), layout (tables and scans), indexing */
  stage?: string;
  /** e.g. "Reading in full: 40 of 161 pages" */
  label: string;
  /** questions can already use the pages read so far */
  searchable: boolean;
  error?: string;
}

type ThreadDocs = Record<string, UploadedDocument>;

interface UploadContextType {
  /** the uploads of this visit, by the chat they were started in */
  uploads: Record<string, ThreadUpload>;
  /** resolves when the report is read (or null when it failed); `onStored` is called as soon as the server has the file */
  upload: (file: File, threadId: string, onStored?: (doc: UploadResponse) => void) => Promise<UploadedDocument | null>;
  /** show the progress of a report the server is already reading */
  watch: (doc: DocumentInfo, threadId: string) => Promise<UploadedDocument | null>;
  setThreadDocument: (threadId: string, doc: UploadedDocument | DocumentInfo) => void;
  getThreadDocument: (threadId: string) => UploadedDocument | null;
  /** a file chosen on another page, uploaded once the chat opens */
  pendingFile: File | null;
  setPendingFile: (file: File | null) => void;
}

const UploadContext = createContext<UploadContextType | undefined>(undefined);

function savedDocs(key: string): ThreadDocs {
  try {
    return JSON.parse(localStorage.getItem(key) || "{}") || {};
  } catch {
    return {};
  }
}

function progressLabel(info: DocumentInfo): string {
  const stage = info.stage || info.status;
  if (stage === "queued") return "Waiting for its turn";
  if (stage === "reading") return `First look: page ${info.pages_done ?? 0} of ${info.page_count}`;
  if (stage === "layout") return `Reading in full: ${info.pages_done ?? 0} of ${info.page_count} pages`;
  if (stage === "indexing") return "Preparing it for questions";
  if (stage === "retrying") return "Retrying after an error";
  return "Processing";
}

export function UploadProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const storageKey = user ? `${LOCAL_STORAGE_KEY_PREFIX}${user.id}` : null;

  const [uploads, setUploads] = useState<Record<string, ThreadUpload>>({});
  /** the newest upload of each chat: an older one stops reporting */
  const runs = useRef<Record<string, number>>({});
  const [pendingFile, setPendingFile] = useState<File | null>(null);

  // the documents bound to chat threads, per account (kept in localStorage)
  const [maps, setMaps] = useState<Record<string, ThreadDocs>>({});
  const threadDocs = useMemo<ThreadDocs>(() => {
    if (!storageKey || typeof window === "undefined") return {};
    return maps[storageKey] ?? savedDocs(storageKey);
  }, [maps, storageKey]);

  useEffect(() => {
    for (const [key, docs] of Object.entries(maps)) {
      try {
        // another tab may have saved chats of its own meanwhile
        localStorage.setItem(key, JSON.stringify({ ...savedDocs(key), ...docs }));
      } catch {
        // storage is full or blocked: the binding still holds for this visit
      }
    }
  }, [maps]);

  const setThreadDocument = useCallback(
    (threadId: string, doc: UploadedDocument | DocumentInfo) => {
      if (!storageKey) return;
      const bound: UploadedDocument = {
        document_id: doc.document_id,
        file_name: doc.file_name,
        page_count: doc.page_count,
        strategy_tier: doc.strategy_tier,
        status: doc.status,
        uploadedAt: "uploadedAt" in doc ? doc.uploadedAt : Date.now(),
      };
      setMaps((m) => ({ ...m, [storageKey]: { ...(m[storageKey] ?? savedDocs(storageKey)), [threadId]: bound } }));
    },
    [storageKey],
  );

  const getThreadDocument = useCallback((threadId: string) => threadDocs[threadId] ?? null, [threadDocs]);

  const start = useCallback((threadId: string, first: ThreadUpload) => {
    const run = (runs.current[threadId] = (runs.current[threadId] ?? 0) + 1);
    const current = () => runs.current[threadId] === run;
    const report = (edit: Partial<ThreadUpload>) => {
      if (current()) setUploads((all) => ({ ...all, [threadId]: { ...all[threadId], ...edit } }));
    };
    setUploads((all) => ({ ...all, [threadId]: first }));
    return { current, report };
  }, []);

  /** Follow a report until it is read. A server that stops answering is asked again: the reading goes on without this page. */
  const follow = useCallback(
    async (first: DocumentInfo, threadId: string, { current, report }: ReturnType<typeof start>) => {
      let info = first;
      let bound = false;
      const since = Date.now();
      let answered = true;
      while (info.status !== "indexed" && info.status !== "failed") {
        report(
          answered
            ? { state: "processing", stage: info.stage, progress: info.progress ?? 0, label: progressLabel(info), searchable: !!info.searchable }
            : { label: "DocMind's server isn't answering. Trying again" },
        );
        if (info.searchable && !bound) {
          bound = true;
          setThreadDocument(threadId, info);
        }
        if (Date.now() - since > LONGEST_MS) {
          throw new Error("This is taking longer than an hour. DocMind goes on reading it: look for it in the library later.");
        }
        await new Promise((r) => setTimeout(r, POLL_MS));
        if (!current()) return null;
        try {
          info = await fetchDocumentStatus(first.document_id);
          answered = true;
        } catch (err) {
          if (!isPassing(err)) throw err;
          answered = false;
        }
      }
      if (info.status === "failed") throw new Error(info.error || "The document could not be read.");
      const doc: UploadedDocument = { ...info, uploadedAt: Date.now() };
      setThreadDocument(threadId, doc);
      report({ state: "indexed", progress: 1, label: "Ready", searchable: true });
      return doc;
    },
    [setThreadDocument],
  );

  const upload = useCallback(
    async (file: File, threadId: string, onStored?: (doc: UploadResponse) => void) => {
      const run = start(threadId, { state: "uploading", fileName: file.name, file, progress: 0, label: "Uploading", searchable: false });
      try {
        const stored = await uploadDocument(file);
        onStored?.(stored);
        return await follow(stored, threadId, run);
      } catch (err) {
        run.report({ state: "error", error: err instanceof Error ? err.message : "The upload failed." });
        return null;
      }
    },
    [start, follow],
  );

  const watch = useCallback(
    async (doc: DocumentInfo, threadId: string) => {
      const run = start(threadId, { state: "processing", fileName: doc.file_name, progress: 0, label: "Reading", searchable: !!doc.searchable });
      try {
        return await follow(doc, threadId, run);
      } catch (err) {
        run.report({ state: "error", error: err instanceof Error ? err.message : "The document could not be read." });
        return null;
      }
    },
    [start, follow],
  );

  const value = useMemo(
    () => ({ uploads, upload, watch, setThreadDocument, getThreadDocument, pendingFile, setPendingFile }),
    [uploads, upload, watch, setThreadDocument, getThreadDocument, pendingFile],
  );
  return <UploadContext.Provider value={value}>{children}</UploadContext.Provider>;
}

export function useUploadContext() {
  const ctx = useContext(UploadContext);
  if (!ctx) {
    throw new Error("useUploadContext must be used within an UploadProvider");
  }
  return ctx;
}
