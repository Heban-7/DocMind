"use client";

import { useEffect, useState } from "react";

import AppShell, { ErrorNote } from "@/components/layout/AppShell";
import EmptyState from "@/components/ui/EmptyState";
import Icon from "@/components/ui/Icon";
import Skeleton from "@/components/ui/Skeleton";
import { useAuth } from "@/context/AuthContext";
import { fetchContactMessages, markContactMessageRead } from "@/lib/api";
import type { ContactMessage } from "@/lib/types";

function when(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

/** Messages from the contact page, for the site's owner: newest first, unread marked. */
export default function MessagesPage() {
  const { user } = useAuth();
  const [messages, setMessages] = useState<ContactMessage[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.is_admin) return;
    fetchContactMessages()
      .then(setMessages)
      .catch((e) => setError(e instanceof Error ? e.message : "Messages could not be loaded."));
  }, [user?.is_admin]);

  const open = (m: ContactMessage) => {
    setOpenId(openId === m.id ? null : m.id);
    if (!m.read_at) {
      markContactMessageRead(m.id).catch(() => undefined);
      setMessages((list) => list && list.map((x) => (x.id === m.id ? { ...x, read_at: new Date().toISOString() } : x)));
    }
  };

  const unread = messages?.filter((m) => !m.read_at).length ?? 0;

  return (
    <AppShell title="Messages">
      {!user?.is_admin ? (
        <EmptyState icon="mail" title="Messages are for the site's owner">
          Messages sent from the contact page are read by DocMind&apos;s owner.
        </EmptyState>
      ) : error ? (
        <ErrorNote message={error} />
      ) : messages === null ? (
        <div className="space-y-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : messages.length === 0 ? (
        <EmptyState icon="mail" title="No messages yet">
          Messages people send from the contact page will appear here.
        </EmptyState>
      ) : (
        <>
          <p className="mb-4 text-small text-graphite">
            {messages.length} message{messages.length === 1 ? "" : "s"}
            {unread ? `, ${unread} unread` : ""}
          </p>
          <ul className="space-y-2">
            {messages.map((m) => {
              const isOpen = openId === m.id;
              return (
                <li key={m.id} className={`rounded-lg border bg-sheet ${m.read_at ? "border-rule" : "border-brand/50"}`}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => open(m)}
                    className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-well"
                  >
                    <span aria-hidden="true" className={`mt-2 h-2 w-2 shrink-0 rounded-full ${m.read_at ? "bg-transparent" : "bg-brand"}`} />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                        <span className={`text-small text-ink ${m.read_at ? "" : "font-bold"}`}>
                          {m.name}
                          {m.organisation ? <span className="font-normal text-graphite">, {m.organisation}</span> : null}
                        </span>
                        <span className="text-caption text-graphite">{when(m.created_at)}</span>
                      </span>
                      <span className="block text-caption font-bold text-brand">{m.topic || "A message"}</span>
                      {!isOpen && <span className="block truncate text-small text-graphite">{m.message}</span>}
                      {!m.read_at && <span className="sr-only">Unread.</span>}
                    </span>
                  </button>
                  {isOpen && (
                    <div className="border-t border-rule px-4 py-4 pl-9">
                      <p className="whitespace-pre-wrap text-body text-ink">{m.message}</p>
                      <a
                        href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.topic || "your message"} (DocMind)`)}`}
                        className="mt-4 inline-flex h-9 items-center gap-2 rounded-full bg-brand px-4 text-small font-bold text-on-brand hover:bg-brand-strong"
                      >
                        <Icon name="mail" size={16} />
                        Reply to {m.email}
                      </a>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </AppShell>
  );
}
