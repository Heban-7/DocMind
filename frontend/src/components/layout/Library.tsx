"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

import { useAuth } from "@/context/AuthContext";
import { fetchDocuments, fetchReviewQueue, fetchThreads } from "@/lib/api";
import type { DocumentInfo, ThreadSummary } from "@/lib/types";

interface Library {
  /** null while the first list loads */
  documents: DocumentInfo[] | null;
  threads: ThreadSummary[];
  /** values waiting for a person on the Review page */
  reviewCount: number;
  refreshDocuments: () => void;
  refreshThreads: () => void;
  refreshReview: () => void;
}

const LibraryContext = createContext<Library | null>(null);

/**
 * The account's documents, chats and review count, shared by the rail and the
 * page. A page that needs them outside AppShell (the chat) provides them
 * itself; AppShell then reuses that one.
 */
export function LibraryProvider({ children }: { children: ReactNode }) {
  const outer = useContext(LibraryContext);
  return outer ? <>{children}</> : <LibraryState>{children}</LibraryState>;
}

function LibraryState({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth();
  const [documents, setDocuments] = useState<DocumentInfo[] | null>(null);
  const [threads, setThreads] = useState<ThreadSummary[]>([]);
  const [reviewCount, setReviewCount] = useState(0);

  const refreshDocuments = useCallback(() => {
    fetchDocuments()
      .then((r) => setDocuments(r.documents))
      .catch(() => setDocuments((cur) => cur ?? []));
  }, []);
  const refreshThreads = useCallback(() => {
    fetchThreads()
      .then((r) => setThreads(r.threads || []))
      .catch(() => undefined);
  }, []);
  const refreshReview = useCallback(() => {
    fetchReviewQueue()
      .then((items) => setReviewCount(items.length))
      .catch(() => undefined);
  }, []);

  // the chat page mounts this before the sign-in is checked, and with the
  // server off that check can take a while: load once it has passed
  useEffect(() => {
    if (!isAuthenticated) return;
    refreshDocuments();
    refreshThreads();
    refreshReview();
  }, [isAuthenticated, refreshDocuments, refreshThreads, refreshReview]);

  return (
    <LibraryContext.Provider value={{ documents, threads, reviewCount, refreshDocuments, refreshThreads, refreshReview }}>
      {children}
    </LibraryContext.Provider>
  );
}

export function useLibrary(): Library {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error("useLibrary must be used inside AppShell");
  return ctx;
}
