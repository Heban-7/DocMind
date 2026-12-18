"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import FileDropzone from "@/components/upload/FileDropzone";
import Menu from "@/components/ui/Menu";
import Modal from "@/components/ui/Modal";
import { useAuth } from "@/context/AuthContext";
import { displayFileName } from "@/lib/boxes";

import type { DocumentInfo, ThreadSummary } from "@/lib/types";
import Icon from "@/components/ui/Icon";

interface SidebarProps {
  onNewChat: () => void;
  threads?: ThreadSummary[];
  activeThreadId?: string;
  onSelectThread?: (threadId: string) => void;
  onUpload: (file: File) => void;
  uploadState: string;
  /** the account's documents; null while they load */
  documents: DocumentInfo[] | null;
  /** below the md breakpoint the sidebar opens as a drawer */
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

const navItems = [
  { href: "/dashboard", label: "Chat", icon: "chat" },
  { href: "/review", label: "Review fields", icon: "fact_check" },
  { href: "/usage", label: "Usage", icon: "payments" },
  { href: "/benchmarks", label: "Benchmarks", icon: "monitoring" },
];

const sectionLabel = "px-4 text-small font-bold text-graphite";
const emptyNote = "px-4 py-2 text-caption text-graphite";

export default function DashboardSidebar({
  onNewChat,
  threads = [],
  activeThreadId,
  onSelectThread,
  onUpload,
  uploadState,
  documents,
  mobileOpen = false,
  onCloseMobile,
}: SidebarProps) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [activeModal, setActiveModal] = useState<"support" | "info" | null>(null);
  const close = () => onCloseMobile?.();

  const body = (
    <>
      <nav aria-label="Workspace" className="flex-1 px-4 space-y-1 overflow-y-auto">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            close();
          }}
          className="w-full flex items-center justify-center gap-2 bg-ink text-on-ink rounded-md px-4 py-3 mb-6 hover:opacity-90 transition-all cursor-pointer"
        >
          <Icon name="add" />
          <span className="text-small font-bold">New Chat</span>
        </button>

        {navItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            onClick={close}
            aria-current={pathname === item.href ? "page" : undefined}
            className={`flex items-center gap-2 rounded-md px-4 py-2 transition-all duration-200 ${
              pathname === item.href
                ? "bg-ink/8 text-ink font-bold"
                : "text-ink hover:bg-well"
            }`}
          >
            <Icon name={item.icon} />
            <span className="text-small">{item.label}</span>
          </Link>
        ))}

        {/* Chat history */}
        <h2 className={`pt-12 pb-2 ${sectionLabel}`}>Chats</h2>
        <div className="space-y-1">
          {threads.length === 0 ? (
            <p className={emptyNote}>Your chats will appear here.</p>
          ) : (
            threads.map((thread) => (
              <button
                type="button"
                key={thread.thread_id}
                onClick={() => {
                  onSelectThread?.(thread.thread_id);
                  close();
                }}
                aria-current={activeThreadId === thread.thread_id ? "true" : undefined}
                className={`w-full text-left flex items-center justify-between gap-1 px-4 py-2 rounded-md transition-all text-ellipsis overflow-hidden whitespace-nowrap cursor-pointer ${
                  activeThreadId === thread.thread_id
                    ? "bg-ink/8 text-ink font-bold"
                    : "text-ink hover:bg-well"
                }`}
                title={thread.document_info ? `Attached PDF: ${displayFileName(thread.document_info.file_name)}` : undefined}
              >
                <span className="flex items-center gap-2 truncate min-w-0">
                  <Icon name="chat_bubble" size={16} className="shrink-0" />
                  <span className="text-small truncate">{thread.title}</span>
                </span>
                {thread.document_info && (
                  <Icon name="description" size={14} className="text-ink shrink-0" />
                )}
              </button>
            ))
          )}
        </div>

        {/* Documents: fields, review and how each page was read */}
        <h2 className={`pt-12 pb-2 ${sectionLabel}`}>Documents</h2>
        <div className="space-y-1">
          {documents === null ? (
            <div className="px-4 py-2 space-y-2" aria-hidden="true">
              <div className="h-4 rounded-sm bg-well animate-pulse" />
              <div className="h-4 w-2/3 rounded-sm bg-well animate-pulse" />
            </div>
          ) : documents.length === 0 ? (
            <p className={emptyNote}>No documents yet. Upload a PDF below.</p>
          ) : (
            documents.slice(0, 12).map((d) => (
              <Link
                key={d.document_id}
                href={`/documents/${d.document_id}`}
                onClick={close}
                className="flex items-center gap-2 px-4 py-2 rounded-md text-ink hover:bg-well"
                title={`${displayFileName(d.file_name)}: fields and pages`}
              >
                <Icon name="description" size={16} className="shrink-0" />
                <span className="text-small truncate">{displayFileName(d.file_name)}</span>
                {d.status !== "indexed" && (
                  <span className="ml-auto text-caption text-graphite shrink-0">{d.status}</span>
                )}
              </Link>
            ))
          )}
        </div>

        <div className="pt-6 pb-4">
          <FileDropzone onUpload={onUpload} uploadState={uploadState} />
        </div>
      </nav>

      {/* Account */}
      <div className="px-4 mt-auto pt-4 pb-4 md:pb-0 border-t border-rule">
        {user && (
          <Menu
            label={`Account: ${user.email}`}
            placement="above-start"
            triggerClassName="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-md border border-rule bg-sheet hover:bg-well text-left"
            trigger={
              <>
                <span className="flex items-center gap-2 min-w-0">
                  <span aria-hidden="true" className="w-8 h-8 rounded-full bg-ink text-on-ink font-bold text-caption flex items-center justify-center shrink-0">
                    {user.email.charAt(0).toUpperCase()}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-caption font-bold text-ink truncate max-w-36">{user.email}</span>
                    <span className="block text-caption text-graphite">Manage account</span>
                  </span>
                </span>
                <Icon name="expand_less" className="text-graphite" />
              </>
            }
            header={<p className="text-caption text-graphite">Signed in</p>}
            items={[
              { label: "Account info", icon: "info", onSelect: () => setActiveModal("info") },
              { label: "Help", icon: "help", onSelect: () => setActiveModal("support") },
              { label: "Sign out", icon: "logout", tone: "query", onSelect: logout },
            ]}
          />
        )}
      </div>
    </>
  );

  const brand = (
    <Link href="/" className="px-6 mb-12 flex items-center gap-2 hover:opacity-80 transition-opacity group" title="Return to Home Page">
      <Image src="/logo.jpg" alt="" width={36} height={36} className="w-9 h-9 rounded-md object-cover" />
      <span>
        <span className="block text-title font-bold text-ink group-hover:text-ink transition-colors">
          DocMind
        </span>
        <span className="block text-caption text-graphite">Document intelligence</span>
      </span>
    </Link>
  );

  return (
    <>
      <aside className="fixed left-0 top-0 h-screen hidden md:flex flex-col py-6 w-70 bg-paper border-r border-rule z-40 text-ink transition-colors">
        {brand}
        {body}
      </aside>

      {/* Below md: the same sidebar as a drawer behind the header's menu button */}
      <Modal
        open={mobileOpen}
        onClose={close}
        title="Menu"
        hideTitle
        variant="drawer"
        className="flex flex-col py-4 bg-paper text-ink md:hidden"
      >
        <div className="flex items-center justify-between pr-4">
          {brand}
          <button
            type="button"
            onClick={close}
            aria-label="Close the menu"
            className="mb-12 w-10 h-10 rounded-full hover:bg-ink/5 flex items-center justify-center"
          >
            <Icon name="close" />
          </button>
        </div>
        {body}
      </Modal>

      {/* Account dialogs */}
      <Modal
        open={activeModal !== null}
        onClose={() => setActiveModal(null)}
        title={activeModal === "support" ? "Help" : "Account"}
        className="max-w-md w-full p-6 space-y-4"
      >
        {activeModal === "info" && (
          <div className="space-y-3 text-small text-ink">
            <div>
              <p className="text-caption text-graphite font-semibold">Email</p>
              <p className="font-medium text-ink">{user?.email}</p>
            </div>
            <div>
              <p className="text-caption text-graphite font-semibold">Account ID</p>
              <p className="font-mono text-caption text-graphite">{user?.id}</p>
            </div>
            <p className="text-caption text-graphite">
              Your documents, chats and fields are visible to this account only. Spending this month is on the{" "}
              <Link href="/usage" className="text-ink hover:underline">Usage</Link> page.
            </p>
          </div>
        )}
        {activeModal === "support" && (
          <div className="space-y-2 text-small">
            <a
              href="https://github.com/Heban-7/DocMind#readme"
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between p-3 bg-paper hover:bg-well rounded-md border border-rule"
            >
              <span className="font-medium text-ink">How DocMind works (README)</span>
              <Icon name="open_in_new" size={16} />
            </a>
            <a
              href="https://github.com/Heban-7/DocMind/issues/new"
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between p-3 bg-paper hover:bg-well rounded-md border border-rule"
            >
              <span className="font-medium text-ink">Report a problem on GitHub</span>
              <Icon name="bug_report" size={16} />
            </a>
          </div>
        )}
        <div className="pt-2 flex justify-end">
          <button
            type="button"
            onClick={() => setActiveModal(null)}
            className="bg-ink text-on-ink text-caption font-bold px-4 py-2 rounded-md hover:opacity-90"
          >
            Close
          </button>
        </div>
      </Modal>
    </>
  );
}
