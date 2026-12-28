"use client";

import { Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";

import ChatInput, { type SearchScope } from "@/components/chat/ChatInput";
import ChatMessage from "@/components/chat/ChatMessage";
import DocumentChip from "@/components/chat/DocumentChip";
import { EvidenceDock, EvidenceProvider, useEvidence } from "@/components/chat/EvidenceView";
import ProcessingProgressMessage from "@/components/chat/ProcessingProgressMessage";
import StarterQuestions from "@/components/chat/StarterQuestions";
import { WelcomeChoices, WelcomeTitle } from "@/components/chat/WelcomeState";
import Sky from "@/components/landing/Sky";
import AppShell from "@/components/layout/AppShell";
import { LibraryProvider, useLibrary } from "@/components/layout/Library";
import Icon from "@/components/ui/Icon";
import IconButton from "@/components/ui/IconButton";
import { useAuth } from "@/context/AuthContext";
import { useChat } from "@/hooks/useChat";
import { useUpload } from "@/hooks/useUpload";
import { fetchDocumentStatus } from "@/lib/api";
import { displayFileName } from "@/lib/boxes";
import { chatPath } from "@/lib/paths";
import type { DocumentInfo } from "@/lib/types";

/** Chosen beside the question box; kept while you visit another page and come back. */
const tools = { model: "", strict: false };

const NO_DOCUMENT_REPLY =
  "You have not uploaded a document yet, so there is nothing to search. Upload a PDF with the paperclip button " +
  "below or Upload a PDF in the library, then ask again.";

export default function DashboardPage() {
  return (
    <LibraryProvider>
      <EvidenceProvider>
        <Suspense fallback={null}>
          <Chat />
        </Suspense>
      </EvidenceProvider>
    </LibraryProvider>
  );
}

function Chat() {
  const search = useSearchParams();
  const { isAuthenticated } = useAuth();
  const { documents, refreshThreads, refreshDocuments } = useLibrary();
  const { messages, isLoading, error, threadId, activeDocId, send, loadThread, newChat, isShown, answerLocally, clearError } = useChat();
  const { uploads, upload, watch, getThreadDocument, setThreadDocument, pendingFile, setPendingFile } = useUpload();
  const { close: closeEvidence } = useEvidence();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scope, setScope] = useState<SearchScope>("report");
  const [strict, setStrict] = useState(tools.strict);
  const [selectedModel, setSelectedModel] = useState(tools.model); // "" = the server default (GET /models)

  // the address says which chat or report is open, so leaving for the fields
  // page (or reloading) and coming back finds it again
  const show = (at: { thread?: string; report?: string } = {}) => window.history.replaceState(null, "", chatPath(at));
  const asked = messages.some((m) => m.role === "user");

  const activeDoc = getThreadDocument(threadId);
  const incoming = uploads[threadId];
  const uploadingNow = !!incoming && (incoming.state === "uploading" || incoming.state === "processing");

  const handleUpload = async (file: File) => {
    clearError();
    setScope("report");
    await upload(file, threadId, (stored) => {
      refreshDocuments(); // the library lists it while it is read
      // the address names the report from now on, so a reload finds it again
      if (isShown(threadId) && !asked) show({ report: stored.document_id });
    });
    refreshDocuments();
    refreshThreads();
  };

  /** Attach a report to a chat, with its progress when the server is still reading it. */
  const attach = (doc: DocumentInfo, id: string) => {
    if (doc.status === "indexed" || doc.searchable) setThreadDocument(id, doc);
    if (doc.status !== "indexed" && !uploads[id]) void watch(doc, id);
  };

  const handleSelectThread = async (id: string) => {
    closeEvidence();
    show({ thread: id });
    const res = await loadThread(id);
    if (res?.document_info) attach(res.document_info, id);
    // another chat may have been opened while this one loaded
    if (isShown(id)) setScope(res?.document_info ? "report" : "all");
  };

  const handlePickDocument = (doc: DocumentInfo) => {
    setScope("report");
    attach(doc, threadId);
    show({ report: doc.document_id });
  };

  const handleNewChat = () => {
    closeEvidence();
    newChat();
    setScope("report");
    show();
  };

  // a chat or a report opened from a link (/dashboard?thread=... or ?report=...), or a file chosen on another page
  const opened = useRef(false);
  useEffect(() => {
    // the account's saved chats and reports are known only once it is signed in
    if (opened.current || !isAuthenticated) return;
    opened.current = true;
    const id = search.get("thread");
    // after this render: opening a chat sets state
    if (id) setTimeout(() => void handleSelectThread(id), 0);
    const report = search.get("report");
    if (!id && report) {
      fetchDocumentStatus(report)
        .then(handlePickDocument)
        .catch(() => show());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);
  useEffect(() => {
    if (!pendingFile) return;
    const file = pendingFile;
    const t = setTimeout(() => {
      setPendingFile(null);
      void handleUpload(file);
    }, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingFile]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, incoming?.state]);

  const handleSend = async (text: string, modelOverride?: string) => {
    const currentDocId = activeDoc?.document_id || activeDocId;
    if (uploadingNow && !incoming.searchable && scope === "report") {
      answerLocally(
        text,
        `${displayFileName(incoming.fileName)} is still being read, so there is nothing to search in it yet. ` +
          "Ask again when its first pages are ready; the progress is at the top of this chat.",
      );
      return;
    }
    // nothing uploaded yet: say so here instead of searching an empty library
    if (!currentDocId && documents !== null && documents.length === 0) {
      answerLocally(text, NO_DOCUMENT_REPLY);
      return;
    }
    const allReports = scope === "all" || !currentDocId;
    show({ thread: threadId });
    await send(threadId, text, {
      documentId: allReports ? undefined : currentDocId,
      federatedSearch: allReports,
      auditMode: strict && !allReports,
      model: modelOverride || selectedModel,
    });
    refreshThreads();
  };

  /** nothing asked and no report chosen: the first screen of a new chat */
  const opening = messages.length === 0 && !isLoading && !incoming && !activeDoc && !search.get("thread") && !search.get("report");

  // the question box glides from the middle to the bottom when the conversation starts, as on the homepage
  const boxRef = useRef<HTMLDivElement>(null);
  const boxTop = useRef<{ opening: boolean; top: number } | null>(null);
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const top = box.getBoundingClientRect().top;
    const was = boxTop.current;
    boxTop.current = { opening, top };
    if (!was || was.opening === opening || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    box.animate([{ transform: `translateY(${was.top - top}px)` }, { transform: "none" }], {
      duration: 800,
      easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
    });
  });

  // what a screen reader hears when an answer finishes
  const last = messages[messages.length - 1];
  const announcement = isLoading
    ? "DocMind is answering."
    : last?.role === "ai" && last.content
      ? last.status === "not_found"
        ? "Answer ready: not found in the document."
        : "Answer ready."
      : "";

  const title = activeDoc ? displayFileName(activeDoc.file_name) : uploadingNow ? displayFileName(incoming.fileName) : "New chat";

  return (
    <AppShell
      title={title}
      fullBleed
      hideTitle={opening}
      backdrop={opening && <Sky className="-z-10" />}
      rail={{
        activeThreadId: threadId,
        onSelectThread: handleSelectThread,
        onNewChat: handleNewChat,
        onUpload: handleUpload,
        uploadState: incoming?.state ?? "idle",
      }}
    >
      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 bg-query-wash px-4 py-2 text-small text-query sm:px-6"
        >
          <span className="flex min-w-0 items-center gap-2">
            <Icon name="error" size={18} />
            <span>{error}</span>
          </span>
          <IconButton icon="close" label="Dismiss the error" size="sm" onClick={clearError} />
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        <div className={`flex min-w-0 flex-1 flex-col ${opening ? "overflow-y-auto" : ""}`}>
          {/* the first screen centres its line and the question box; a conversation fills the height above the box */}
          <section
            ref={scrollRef}
            aria-label="Conversation"
            className={opening ? "mt-auto shrink-0" : "flex min-h-0 flex-1 flex-col items-center overflow-y-auto"}
          >
            {opening && <WelcomeTitle documents={documents} />}
            <div className={opening ? "hidden" : "flex w-full max-w-reading flex-1 flex-col px-4 py-6 sm:px-6 sm:py-10"}>
              {uploadingNow || incoming?.state === "error" ? (
                <ProcessingProgressMessage
                  upload={incoming}
                  onRetry={incoming.file ? () => void handleUpload(incoming.file as File) : undefined}
                />
              ) : activeDoc ? (
                <DocumentChip docId={activeDoc.document_id} fileName={activeDoc.file_name} pages={activeDoc.page_count} chat={asked ? threadId : undefined} />
              ) : null}

              {activeDoc && !uploadingNow && messages.length === 0 && !isLoading && (
                <StarterQuestions docId={activeDoc.document_id} onAsk={(q) => void handleSend(q)} />
              )}

              <div className="space-y-10 pb-4">
                {messages.map((msg) => (
                  <ChatMessage key={msg.id} message={msg} />
                ))}
              </div>
            </div>
          </section>

          <p className="sr-only" role="status" aria-live="polite">
            {announcement}
          </p>

          <div ref={boxRef} className="relative z-30">
          <ChatInput
            onSend={handleSend}
            isLoading={isLoading}
            onAttachFile={handleUpload}
            selectedModel={selectedModel}
            onSelectModel={(id) => {
              tools.model = id;
              setSelectedModel(id);
            }}
            scope={scope}
            onScope={setScope}
            hasReport={!!(activeDoc?.document_id || activeDocId)}
            strict={strict}
            onStrict={(on) => {
              tools.strict = on;
              setStrict(on);
            }}
            opening={opening}
          />
          </div>
          {opening && (
            <div className="mb-auto shrink-0">
              <WelcomeChoices documents={documents} onPickDocument={handlePickDocument} onUpload={handleUpload} />
            </div>
          )}
        </div>
        <EvidenceDock />
      </div>
    </AppShell>
  );
}
