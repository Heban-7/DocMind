"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import { useTheme } from "@/components/ThemeProvider";
import { useLibrary } from "@/components/layout/Library";
import Icon from "@/components/ui/Icon";
import Menu from "@/components/ui/Menu";
import Skeleton from "@/components/ui/Skeleton";
import FileDropzone from "@/components/upload/FileDropzone";
import { useAuth } from "@/context/AuthContext";
import { useUploadContext } from "@/context/UploadContext";
import { displayFileName } from "@/lib/boxes";
import { chatPath, fieldsPath } from "@/lib/paths";
import type { ThreadSummary } from "@/lib/types";

/** What the chat page wires into the rail; other pages navigate to the chat instead. */
export interface RailHandlers {
  activeThreadId?: string;
  onSelectThread?: (threadId: string) => void;
  onNewChat?: () => void;
  onUpload?: (file: File) => void;
  uploadState?: string;
}

const rowBase = "w-full flex items-center gap-2 rounded-md px-3 py-2 text-left text-small";

function ChatRow({ thread, active, onOpen }: { thread: ThreadSummary; active: boolean; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-current={active ? "true" : undefined}
      className={`${rowBase} ${active ? "bg-brand-wash font-bold text-ink" : "text-ink hover:bg-line/15"}`}
      title={thread.title}
    >
      <Icon name="chat_bubble" size={16} className="text-graphite" />
      <span className="truncate">{thread.title}</span>
    </button>
  );
}

/**
 * The one navigation of the signed-in app: the pages, then the library
 * (each document with its chats), the upload, and the account.
 */
export default function Rail({ handlers = {}, onNavigate }: { handlers?: RailHandlers; onNavigate?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const { documents, threads, reviewCount } = useLibrary();
  const { setPendingFile } = useUploadContext();
  const done = () => onNavigate?.();

  const openThread = (id: string) => {
    if (handlers.onSelectThread) handlers.onSelectThread(id);
    else router.push(chatPath({ thread: id }));
    done();
  };
  const newChat = () => {
    if (handlers.onNewChat) handlers.onNewChat();
    else router.push("/dashboard");
    done();
  };
  const upload = (file: File) => {
    if (handlers.onUpload) handlers.onUpload(file);
    else {
      // uploads are watched from the chat: hand the file over and go there
      setPendingFile(file);
      router.push("/dashboard");
    }
    done();
  };

  const byDoc = new Map<string, ThreadSummary[]>();
  const loose: ThreadSummary[] = [];
  for (const t of threads) {
    if (t.document_id) byDoc.set(t.document_id, [...(byDoc.get(t.document_id) || []), t]);
    else loose.push(t);
  }

  return (
    <div className="flex h-full flex-col">
      <Link href="/" onClick={done} className="mx-4 mb-4 flex items-center gap-2 rounded-md" aria-label="DocMind: home page">
        <Image src="/logo.jpg" alt="" width={32} height={32} className="h-8 w-8 rounded-md object-cover" />
        <span className="font-display text-title font-semibold text-ink">DocMind</span>
      </Link>

      <div className="px-4">
        <button
          type="button"
          onClick={newChat}
          className="mb-3 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-action font-bold text-on-action hover:bg-action-strong"
        >
          <Icon name="add" size={18} />
          New chat
        </button>
      </div>

      <section aria-labelledby="library-title" className="mt-3 flex min-h-0 flex-1 flex-col">
        <h2 id="library-title" className="px-7 pb-1 text-small font-bold text-graphite">
          Library
        </h2>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-2">
          {documents === null ? (
            <div className="space-y-2 px-3 py-2">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          ) : documents.length === 0 ? (
            <p className="px-3 py-2 text-caption text-graphite">No reports yet. Upload a PDF below to start.</p>
          ) : (
            <ul className="space-y-2">
              {documents.map((d) => {
                const chats = byDoc.get(d.document_id) || [];
                const open = chats.find((t) => t.thread_id === handlers.activeThreadId);
                const here = pathname === `/documents/${d.document_id}`;
                return (
                  <li key={d.document_id}>
                    <Link
                      href={fieldsPath(d.document_id, { chat: open?.thread_id })}
                      onClick={done}
                      aria-current={here ? "page" : undefined}
                      className={`${rowBase} ${here ? "bg-brand-wash font-bold text-ink" : "text-ink hover:bg-line/15"}`}
                      title={`${displayFileName(d.file_name)}: fields and pages`}
                    >
                      <Icon name="description" size={16} className="text-graphite" />
                      <span className="flex-1 truncate">{displayFileName(d.file_name)}</span>
                      {d.status !== "indexed" && <span className="text-caption text-graphite">{d.status === "failed" ? "failed" : "reading"}</span>}
                    </Link>
                    {chats.length > 0 && (
                      <ul className="ml-4 border-l border-rule pl-1">
                        {chats.map((t) => (
                          <li key={t.thread_id}>
                            <ChatRow thread={t} active={handlers.activeThreadId === t.thread_id} onOpen={() => openThread(t.thread_id)} />
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {loose.length > 0 && (
            <>
              <h3 className="px-3 pb-1 pt-4 text-caption font-bold text-graphite">Chats across all reports</h3>
              <ul>
                {loose.map((t) => (
                  <li key={t.thread_id}>
                    <ChatRow thread={t} active={handlers.activeThreadId === t.thread_id} onOpen={() => openThread(t.thread_id)} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
        <div className="px-4 pt-2">
          <FileDropzone onUpload={upload} uploadState={handlers.uploadState || "idle"} compact />
        </div>
      </section>

      {user && (
        <div className="mt-3 px-4 pt-1">
          <Menu
            label={`Account: ${user.email}`}
            triggerSpeaks
            placement="above-start"
            triggerClassName="w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-left ring-1 ring-line/40 hover:bg-line/20"
            trigger={
              <>
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-action text-caption font-bold text-on-action"
                  >
                    {user.email.charAt(0).toUpperCase()}
                    {reviewCount > 0 && <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-query ring-2 ring-paper" />}
                  </span>
                  <span className="min-w-0">
                    <span className="block max-w-40 truncate text-caption font-bold text-ink">{user.email}</span>
                    <span className="block text-caption text-graphite">
                      {reviewCount > 0 ? `Account, ${reviewCount} to review` : "Account, usage and settings"}
                    </span>
                  </span>
                </span>
                <Icon name="expand_less" size={18} className="text-graphite" />
              </>
            }
            header={<p className="text-caption text-graphite">Signed in</p>}
            items={[
              {
                label: "Review",
                icon: "fact_check",
                badge: reviewCount > 0 ? String(reviewCount) : undefined,
                onSelect: () => {
                  router.push("/review");
                  done();
                },
              },
              ...(user.is_admin
                ? [
                    {
                      label: "Messages",
                      icon: "mail",
                      onSelect: () => {
                        router.push("/messages");
                        done();
                      },
                    },
                  ]
                : []),
              {
                label: "Usage and spending",
                icon: "payments",
                onSelect: () => {
                  router.push("/usage");
                  done();
                },
              },
              {
                label: theme === "light" ? "Dark theme" : "Light theme",
                icon: theme === "light" ? "dark_mode" : "light_mode",
                onSelect: toggle,
                separated: true,
              },
              { label: "Home page", icon: "home", onSelect: () => router.push("/") },
              { label: "Benchmarks", icon: "monitoring", onSelect: () => router.push("/benchmarks") },
              {
                label: "How DocMind works",
                icon: "help",
                onSelect: () => window.open("https://github.com/Heban-7/DocMind#readme", "_blank", "noreferrer"),
              },
              { label: "About", icon: "info", onSelect: () => router.push("/about") },
              { label: "Sign out", icon: "logout", tone: "query", onSelect: logout },
            ]}
          />
        </div>
      )}
    </div>
  );
}
