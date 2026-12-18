"use client";

import { useCallback, useEffect, useState } from "react";

import { fetchDocuments } from "@/lib/api";
import type { DocumentInfo } from "@/lib/types";

/** The account's documents: null while the first list loads, refreshed when `key` changes. */
export function useDocuments(key: unknown) {
  const [documents, setDocuments] = useState<DocumentInfo[] | null>(null);

  const refresh = useCallback(() => {
    fetchDocuments()
      .then((r) => setDocuments(r.documents))
      .catch(() => setDocuments((cur) => cur ?? []));
  }, []);

  useEffect(() => {
    refresh();
  }, [key, refresh]);

  return { documents, refresh };
}
