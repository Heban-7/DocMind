"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";

import ChatInput, { type SearchScope } from "@/components/chat/ChatInput";
import ChatMessage from "@/components/chat/ChatMessage";
import DocumentChip from "@/components/chat/DocumentChip";
import { EvidenceDock, EvidenceProvider, useEvidence } from "@/components/chat/EvidenceView";
import ProcessingProgressMessage from "@/components/chat/ProcessingProgressMessage";
import StarterQuestions from "@/components/chat/StarterQuestions";
import WelcomeState from "@/components/chat/WelcomeState";
import AppShell from "@/components/layout/AppShell";
import { LibraryProvider, useLibrary } from "@/components/layout/Library";
import Icon from "@/components/ui/Icon";
import IconButton from "@/components/ui/IconButton";
import { useChat } from "@/hooks/useChat";
import { useUpload } from "@/hooks/useUpload";
import { displayFileName } from "@/lib/boxes";
import type { DocumentInfo } from "@/lib/types";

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
  const { documents, refreshThreads, refreshDocuments } = useLibrary();
  const { messages, isLoading, error: chatError, threadId, activeDocId, send, loadThread, newChat, answerLocally } = useChat();
  const {
    uploadState,
    uploadingThreadId,
    selectedFile,
    error: uploadError,
    upload,
    getThreadDocument,
    setThreadDocument,
    progress,
    progressLabel,
    pendingFile,
    setPendingFile,
  } = useUpload();
  const { close: closeEvidence } = useEvidence();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scope, setScope] = useState<SearchScope>("report");
  const [strict, setStrict] = useState(false);
  const [selectedModel, setSelectedModel] = useState(""); // "" = the server default (GET /models)
  const [dismissedError, setDismissedError] = useState<string | null>(null);

  const activeDoc = getThreadDocument(threadId);
  const isCurrentThreadUploading = uploadingThreadId === threadId && uploadState !== "idle";
  const uploadingNow = isCurrentThreadUploading && uploadState !== "indexed";

  const latestError = chatError || null;
  const activeError = latestError && latestError !== dismissedError ? latestError : null;

  const handleUpload = async (file: File) => {
    setDismissedError(null);
    const doc = await upload(file, threadId);
    if (doc) {
      setThreadDocument(threadId, doc);
      setScope("report");
    }
    refreshDocuments();
    refreshThreads();
  };

  const handleSelectThread = async (id: string) => {
    closeEvidence();
    const res = await loadThread(id);
    if (res?.document_info) setThreadDocument(id, res.document_info);
    setScope(res?.document_info ? "report" : "all");
    window.history.replaceState(null, "", `/dashboard?thread=${encodeURIComponent(id)}`);
  };

  const handleNewChat = () => {
    closeEvidence();
    newChat();
    setScope("report");
    window.history.replaceState(null, "", "/dashboard");
  };

  // a chat opened from a link (/dashboard?thread=...), or a file chosen on another page
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    const id = search.get("thread");
    // after this render: opening a chat sets state
    if (id) setTimeout(() => void handleSelectThread(id), 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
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
  }, [messages, uploadState]);

  const handleSend = async (text: string, modelOverride?: string) => {
    const currentDocId = activeDoc?.document_id || activeDocId;
    // nothing uploaded yet: say so here instead of searching an empty library
    if (!currentDocId && documents !== null && documents.length === 0) {
      answerLocally(text, NO_DOCUMENT_REPLY);
      return;
    }
    const allReports = scope === "all" || !currentDocId;
    await send(text, allReports ? undefined : currentDocId, {
      federatedSearch: allReports,
      auditMode: strict && !allReports,
      model: modelOverride || selectedModel,
    });
    refreshThreads();
  };

  const handlePickDocument = (doc: DocumentInfo) => {
    setScope("report");
    setThreadDocument(threadId, doc);
  };

  // what a screen reader hears when an answer finishes
  const last = messages[messages.length - 1];
  const announcement = isLoading
    ? "DocMind is answering."
    : last?.role === "ai" && last.content
      ? last.status === "not_found"
        ? "Answer ready: not found in the document."
        : "Answer ready."
      : "";

  const title = activeDoc ? displayFileName(activeDoc.file_name) : uploadingNow && selectedFile ? displayFileName(selectedFile.name) : "New chat";

  return (
    <AppShell
      title={title}
      fullBleed
      rail={{
        activeThreadId: threadId,
        onSelectThread: handleSelectThread,
        onNewChat: handleNewChat,
        onUpload: handleUpload,
        uploadState: isCurrentThreadUploading ? uploadState : "idle",
      }}
    >
      {activeError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 border-b border-query/40 bg-query-wash px-4 py-2 text-small text-query sm:px-6"
        >
          <span className="flex min-w-0 items-center gap-2">
            <Icon name="error" size={18} />
            <span>{activeError}</span>
          </span>
          <IconButton icon="close" label="Dismiss the error" size="sm" onClick={() => setDismissedError(latestError)} />
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col">
          <section ref={scrollRef} aria-label="Conversation" className="flex min-h-0 flex-1 flex-col items-center overflow-y-auto">
            <div className="flex w-full max-w-reading flex-1 flex-col px-4 py-6 sm:px-6 sm:py-10">
              {messages.length === 0 && !isCurrentThreadUploading && !activeDoc && (
                <WelcomeState documents={documents} onPickDocument={handlePickDocument} onUpload={handleUpload} />
              )}

              {isCurrentThreadUploading && (uploadingNow || uploadState === "error") ? (
                <ProcessingProgressMessage
                  fileName={selectedFile?.name || "Document.pdf"}
                  fileSizeMb={selectedFile ? (selectedFile.size / (1024 * 1024)).toFixed(2) : null}
                  uploadState={uploadState}
                  progress={progress}
                  progressLabel={progressLabel}
                  error={uploadError}
                  onRetry={selectedFile ? () => void handleUpload(selectedFile) : undefined}
                />
              ) : activeDoc ? (
                <DocumentChip docId={activeDoc.document_id} fileName={activeDoc.file_name} pages={activeDoc.page_count} />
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

          <ChatInput
            onSend={handleSend}
            isLoading={isLoading}
            onAttachFile={handleUpload}
            selectedModel={selectedModel}
            onSelectModel={setSelectedModel}
            scope={scope}
            onScope={setScope}
            hasReport={!!(activeDoc?.document_id || activeDocId)}
            strict={strict}
            onStrict={setStrict}
          />
        </div>
        <EvidenceDock />
      </div>
    </AppShell>
  );
}
