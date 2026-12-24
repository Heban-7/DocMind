"use client";

import { useCallback, useRef, useState } from "react";

import { NO_CONVERSATION, useConversations } from "@/context/ChatContext";

/** The conversation on the screen: which one it is, and what can be done with it. */
export function useChat() {
  const { conversations, ask, open, answerLocally: answerIn, clearError: clearIn } = useConversations();
  const [threadId, setThreadId] = useState<string>(() => crypto.randomUUID());
  const shown = useRef(threadId);
  const { messages, busy, error, documentId } = conversations[threadId] ?? NO_CONVERSATION;

  const goTo = useCallback((id: string) => {
    shown.current = id;
    setThreadId(id);
  }, []);

  const loadThread = useCallback(
    (id: string) => {
      goTo(id);
      return open(id);
    },
    [goTo, open],
  );
  const newChat = useCallback(() => goTo(crypto.randomUUID()), [goTo]);
  /** false once the person has moved on to another chat, for work that finishes later */
  const isShown = useCallback((id: string) => shown.current === id, []);

  return {
    messages,
    isLoading: busy,
    error,
    threadId,
    activeDocId: documentId,
    send: ask,
    loadThread,
    newChat,
    isShown,
    answerLocally: useCallback((question: string, answer: string) => answerIn(threadId, question, answer), [answerIn, threadId]),
    clearError: useCallback(() => clearIn(threadId), [clearIn, threadId]),
  };
}
