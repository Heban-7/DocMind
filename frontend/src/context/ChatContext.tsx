"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";

import { fetchHistory, sendChatMessageStream } from "@/lib/api";
import type { ChatMessageUI, HistoryResponse } from "@/lib/types";

/** One conversation as this browser knows it. */
export interface Conversation {
  messages: ChatMessageUI[];
  /** an answer is being written, or the saved conversation is loading */
  busy: boolean;
  error: string | null;
  documentId?: string;
}

const EMPTY: Conversation = { messages: [], busy: false, error: null };

interface AskOptions {
  documentId?: string | null;
  federatedSearch?: boolean;
  auditMode?: boolean;
  model?: string;
}

interface ChatContextType {
  conversations: Record<string, Conversation>;
  ask: (threadId: string, text: string, options?: AskOptions) => Promise<void>;
  /** load a saved conversation; one whose answer is still being written here is shown as it stands */
  open: (threadId: string) => Promise<HistoryResponse | null>;
  /** a question answered here, without the server (for example: no document uploaded yet) */
  answerLocally: (threadId: string, question: string, answer: string, status?: string) => void;
  clearError: (threadId: string) => void;
  /** drop the chats about a report that was deleted */
  forget: (documentId: string) => void;
}

const ChatContext = createContext<ChatContextType | undefined>(undefined);

const message = (role: "user" | "ai", content: string, more: Partial<ChatMessageUI> = {}): ChatMessageUI => ({
  id: crypto.randomUUID(),
  role,
  content,
  timestamp: Date.now(),
  ...more,
});

/**
 * Every conversation by its thread, kept above the pages: an answer is written
 * into the conversation that asked for it, whatever is on the screen by then
 * (another chat, a new one, or a page outside the chat).
 */
export function ChatProvider({ children }: { children: ReactNode }) {
  const [conversations, setConversations] = useState<Record<string, Conversation>>({});
  /** threads whose answer is being written, readable without waiting for a render */
  const writing = useRef(new Set<string>());

  const change = useCallback((threadId: string, edit: (c: Conversation) => Partial<Conversation>) => {
    setConversations((all) => {
      const now = all[threadId] ?? EMPTY;
      return { ...all, [threadId]: { ...now, ...edit(now) } };
    });
  }, []);

  const ask = useCallback(
    async (threadId: string, text: string, { documentId, federatedSearch, auditMode, model }: AskOptions = {}) => {
      if (writing.current.has(threadId)) return;
      writing.current.add(threadId);
      const reply = message("ai", "", { provenance: [] });
      const editReply = (edit: (m: ChatMessageUI) => Partial<ChatMessageUI>) =>
        change(threadId, (c) => ({ messages: c.messages.map((m) => (m.id === reply.id ? { ...m, ...edit(m) } : m)) }));

      change(threadId, (c) => ({
        messages: [...c.messages, message("user", text), reply],
        busy: true,
        error: null,
        documentId: documentId || c.documentId,
      }));

      await sendChatMessageStream(
        {
          message: text,
          thread_id: threadId,
          document_id: federatedSearch ? undefined : documentId || undefined,
          federated_search: federatedSearch,
          audit_mode: auditMode,
          model,
        },
        (token) => editReply((m) => ({ content: m.content + token })),
        // the checked answer replaces the streamed text: the verifier may have
        // removed a sentence the evidence does not support
        (done) =>
          editReply((m) => ({
            content: done.answer || m.content,
            marked: done.answerMarked,
            provenance: done.provenance,
            status: done.status,
            followUps: done.followUps,
            stage: undefined,
          })),
        // drop the half-written answer: an error is not an answer
        (err) =>
          change(threadId, (c) => ({
            messages: c.messages.filter((m) => m.id !== reply.id),
            error: err.message || "The answer failed. Please ask again.",
          })),
        (stage) => editReply(() => ({ stage })),
      );
      writing.current.delete(threadId);
      change(threadId, () => ({ busy: false }));
    },
    [change],
  );

  const open = useCallback(
    async (threadId: string) => {
      const live = writing.current.has(threadId);
      if (!live) change(threadId, () => ({ busy: true, error: null }));
      try {
        const saved = await fetchHistory(threadId);
        change(threadId, (c) =>
          // the server saves an answer once it is finished: until then, what this browser holds is newer
          live || c.messages.length >= Math.max(1, saved.messages.length)
            ? { busy: writing.current.has(threadId), documentId: c.documentId || saved.document_id || undefined }
            : {
                busy: false,
                documentId: saved.document_id || undefined,
                // answers keep their citations and status (stored with the thread since UI Phase 0)
                messages: saved.messages.map((m) =>
                  message(m.role === "human" || m.role === "user" ? "user" : "ai", m.content, {
                    provenance: m.provenance ?? undefined,
                    status: m.status ?? undefined,
                    marked: m.marked ?? undefined,
                  }),
                ),
              },
        );
        return saved;
      } catch (err) {
        if (!live) change(threadId, () => ({ busy: false, error: err instanceof Error ? err.message : "This chat could not be loaded." }));
        return null;
      }
    },
    [change],
  );

  const answerLocally = useCallback(
    (threadId: string, question: string, answer: string, status = "no_document") =>
      change(threadId, (c) => ({ messages: [...c.messages, message("user", question), message("ai", answer, { status })] })),
    [change],
  );

  const clearError = useCallback((threadId: string) => change(threadId, () => ({ error: null })), [change]);

  const forget = useCallback(
    (documentId: string) => setConversations((all) => Object.fromEntries(Object.entries(all).filter(([, c]) => c.documentId !== documentId))),
    [],
  );

  const value = useMemo(
    () => ({ conversations, ask, open, answerLocally, clearError, forget }),
    [conversations, ask, open, answerLocally, clearError, forget],
  );
  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

export function useConversations(): ChatContextType {
  const ctx = useContext(ChatContext);
  if (!ctx) throw new Error("useConversations must be used within a ChatProvider");
  return ctx;
}

export const NO_CONVERSATION = EMPTY;
