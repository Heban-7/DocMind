"use client";

import { useRef, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import DashboardSidebar from "@/components/layout/DashboardSidebar";
import DashboardHeader from "@/components/layout/DashboardHeader";
import ChatMessage from "@/components/chat/ChatMessage";
import ChatInput from "@/components/chat/ChatInput";
import WelcomeState from "@/components/chat/WelcomeState";
import { useChat } from "@/hooks/useChat";
import { useDocuments } from "@/hooks/useDocuments";
import { useUpload } from "@/hooks/useUpload";
import { useThreads } from "@/hooks/useThreads";
import { useAuth } from "@/context/AuthContext";
import type { DocumentInfo } from "@/lib/types";

import ProcessingProgressMessage from "@/components/chat/ProcessingProgressMessage";

const NO_DOCUMENT_REPLY =
  "You have not uploaded a document yet, so there is nothing to search. Upload a PDF with the paperclip button " +
  "below or the Upload a PDF button, then ask again.";

export default function DashboardPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading } = useAuth();

  // All custom hooks called unconditionally at top level
  const { messages, isLoading, error: chatError, threadId, activeDocId, send, loadThread, newChat, answerLocally } = useChat();
  const { uploadState, uploadingThreadId, selectedFile, error: uploadError, upload, getThreadDocument, setThreadDocument, progress, progressLabel } = useUpload();
  const { threads, refresh: refreshThreads } = useThreads();
  const { documents } = useDocuments(uploadState);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [federatedSearch, setFederatedSearch] = useState(false);
  const [auditMode, setAuditMode] = useState(false);
  const [selectedModel, setSelectedModel] = useState(""); // "" = the server default (GET /models)
  const [dismissedError, setDismissedError] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  // Auth guard: redirect to login if not authenticated
  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.replace("/login");
    }
  }, [authLoading, isAuthenticated, router]);

  // Strictly resolve document ONLY for this exact thread
  const activeDoc = getThreadDocument(threadId);
  const isCurrentThreadUploading = uploadingThreadId === threadId && uploadState !== "idle";

  // the latest error shows until it is dismissed
  const latestError = chatError || uploadError || null;
  const activeError = latestError && latestError !== dismissedError ? latestError : null;

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, uploadState]);

  // Show loading while checking auth
  if (authLoading || !isAuthenticated) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-slate-50 dark:bg-[#03050f]">
        <div role="status" className="flex items-center gap-3 text-slate-600 dark:text-slate-400">
          <span aria-hidden="true" className="material-symbols-outlined animate-spin">progress_activity</span>
          <span className="text-sm font-medium">Checking your sign-in…</span>
        </div>
      </div>
    );
  }

  const handleSend = async (text: string, modelOverride?: string) => {
    const currentDocId = activeDoc?.document_id || activeDocId;
    // nothing uploaded yet: say so here instead of searching an empty library
    if (!currentDocId && documents !== null && documents.length === 0) {
      answerLocally(text, NO_DOCUMENT_REPLY);
      return;
    }
    const targetModel = modelOverride || selectedModel;
    const isFederated = federatedSearch || !currentDocId;
    const targetDocId = isFederated ? undefined : currentDocId;
    await send(text, targetDocId, {
      federatedSearch: isFederated,
      auditMode,
      model: targetModel,
    });
    refreshThreads();
  };

  const handleUpload = async (file: File) => {
    const doc = await upload(file, threadId);
    if (doc) {
      setThreadDocument(threadId, doc);
    }
    refreshThreads();
  };

  const handlePickDocument = (doc: DocumentInfo) => {
    setFederatedSearch(false);
    setThreadDocument(threadId, doc);
  };

  const handleSelectThread = async (id: string) => {
    const res = await loadThread(id);
    if (res?.document_info) {
      setThreadDocument(id, res.document_info);
    }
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

  return (
    <>
      <DashboardSidebar
        onNewChat={newChat}
        threads={threads}
        activeThreadId={threadId}
        onSelectThread={handleSelectThread}
        onUpload={handleUpload}
        uploadState={isCurrentThreadUploading ? uploadState : "idle"}
        documents={documents}
        mobileOpen={menuOpen}
        onCloseMobile={() => setMenuOpen(false)}
      />

      {/* Main Content Canvas: min-w-0 lets it shrink to the screen instead of growing with its header */}
      <main className="flex-1 min-w-0 md:ml-[280px] h-screen flex flex-col bg-slate-50 dark:bg-[#03050f] text-slate-900 dark:text-white relative transition-colors">
        <h1 className="sr-only">Chat</h1>

        <DashboardHeader
          onOpenMenu={() => setMenuOpen(true)}
          federatedSearch={federatedSearch}
          onToggleFederated={() => {
            setFederatedSearch((prev) => {
              const next = !prev;
              if (next) setAuditMode(false);
              return next;
            });
          }}
          auditMode={auditMode}
          onToggleAudit={() => {
            setAuditMode((prev) => {
              const next = !prev;
              if (next) setFederatedSearch(false);
              return next;
            });
          }}
        />

        {/* Error Alert Banner */}
        {activeError && (
          <div role="alert" className="bg-red-500/10 border-b border-red-500/30 text-red-800 dark:text-red-200 px-md sm:px-lg py-sm flex items-center justify-between gap-sm z-20 text-body-sm">
            <div className="flex items-center gap-sm min-w-0">
              <span aria-hidden="true" className="material-symbols-outlined text-[18px] shrink-0">error</span>
              <span>{activeError}</span>
            </div>
            <button
              type="button"
              onClick={() => setDismissedError(latestError)}
              className="hover:bg-red-500/20 p-1.5 rounded transition-colors shrink-0"
              aria-label="Dismiss the error"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">close</span>
            </button>
          </div>
        )}

        {/* Chat Workspace Area */}
        <section ref={scrollRef} aria-label="Conversation" className="flex-1 min-h-0 overflow-y-auto flex flex-col items-center">
          <div className="w-full max-w-[800px] px-md sm:px-lg py-lg sm:py-xl flex-1 flex flex-col">
            {/* Welcome State (no messages, no upload in progress, no document bound to this thread) */}
            {messages.length === 0 && !isCurrentThreadUploading && !activeDoc && (
              <WelcomeState documents={documents} onPickDocument={handlePickDocument} onUpload={handleUpload} />
            )}

            {/* Inline Document Processing Progress Card / Attached Document Banner */}
            {(isCurrentThreadUploading || activeDoc) && (
              <ProcessingProgressMessage
                fileName={activeDoc?.file_name || (isCurrentThreadUploading ? selectedFile?.name : null) || "Document.pdf"}
                fileSizeMb={selectedFile && isCurrentThreadUploading ? (selectedFile.size / (1024 * 1024)).toFixed(2) : null}
                uploadState={isCurrentThreadUploading ? uploadState : "indexed"}
                progress={isCurrentThreadUploading ? progress : 1}
                progressLabel={isCurrentThreadUploading ? progressLabel : ""}
                strategyTier={activeDoc?.strategy_tier}
              />
            )}

            {/* Chat Messages */}
            <div className="space-y-xl pb-md">
              {messages.map((msg) => (
                <ChatMessage key={msg.id} message={msg} />
              ))}
            </div>
          </div>
        </section>

        <p className="sr-only" role="status" aria-live="polite">
          {announcement}
        </p>

        {/* Input Bar */}
        <ChatInput
          onSend={handleSend}
          isLoading={isLoading}
          onAttachFile={handleUpload}
          selectedModel={selectedModel}
          onSelectModel={setSelectedModel}
        />
      </main>
    </>
  );
}
