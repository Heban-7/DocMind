"use client";

import { useState, useRef, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import FileDropzone from "@/components/upload/FileDropzone";
import Modal from "@/components/ui/Modal";
import { useAuth } from "@/context/AuthContext";
import { displayFileName } from "@/lib/boxes";

import type { DocumentInfo, ThreadSummary } from "@/lib/types";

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

const sectionLabel = "px-4 font-label-md text-label-md text-slate-600 dark:text-slate-400 uppercase tracking-wider";
const emptyNote = "px-4 py-2 text-xs text-slate-600 dark:text-slate-400";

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
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
  const [activeModal, setActiveModal] = useState<"support" | "info" | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const close = () => onCloseMobile?.();

  // Close the account menu when clicking outside it
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsAccountMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const body = (
    <>
      <nav aria-label="Workspace" className="flex-1 px-md space-y-xs overflow-y-auto">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            close();
          }}
          className="w-full flex items-center justify-center gap-sm bg-primary text-on-primary rounded-lg px-4 py-3 mb-lg hover:opacity-90 transition-all shadow-sm cursor-pointer"
        >
          <span aria-hidden="true" className="material-symbols-outlined text-[20px]">add</span>
          <span className="font-label-md text-label-md font-bold">New Chat</span>
        </button>

        {navItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            onClick={close}
            aria-current={pathname === item.href ? "page" : undefined}
            className={`flex items-center gap-sm rounded-lg px-4 py-2 transition-all duration-200 ${
              pathname === item.href
                ? "bg-primary/10 text-primary dark:bg-white/10 dark:text-white font-bold"
                : "text-slate-700 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-white/5"
            }`}
          >
            <span aria-hidden="true" className="material-symbols-outlined">{item.icon}</span>
            <span className="font-label-md text-label-md">{item.label}</span>
          </Link>
        ))}

        {/* Chat history */}
        <h2 className={`pt-xl pb-sm ${sectionLabel}`}>Chats</h2>
        <div className="space-y-xs">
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
                className={`w-full text-left flex items-center justify-between gap-xs px-4 py-2 rounded-lg transition-all text-ellipsis overflow-hidden whitespace-nowrap cursor-pointer ${
                  activeThreadId === thread.thread_id
                    ? "bg-primary/10 text-primary dark:bg-white/10 dark:text-white font-bold"
                    : "text-slate-700 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-white/5"
                }`}
                title={thread.document_info ? `Attached PDF: ${displayFileName(thread.document_info.file_name)}` : undefined}
              >
                <span className="flex items-center gap-sm truncate min-w-0">
                  <span aria-hidden="true" className="material-symbols-outlined text-sm shrink-0">chat_bubble</span>
                  <span className="font-body-sm text-body-sm truncate">{thread.title}</span>
                </span>
                {thread.document_info && (
                  <span aria-hidden="true" className="material-symbols-outlined text-[14px] text-primary shrink-0">
                    description
                  </span>
                )}
              </button>
            ))
          )}
        </div>

        {/* Documents: fields, review and how each page was read */}
        <h2 className={`pt-xl pb-sm ${sectionLabel}`}>Documents</h2>
        <div className="space-y-xs">
          {documents === null ? (
            <div className="px-4 py-2 space-y-2" aria-hidden="true">
              <div className="h-4 rounded bg-slate-200 dark:bg-slate-800 animate-pulse" />
              <div className="h-4 w-2/3 rounded bg-slate-200 dark:bg-slate-800 animate-pulse" />
            </div>
          ) : documents.length === 0 ? (
            <p className={emptyNote}>No documents yet. Upload a PDF below.</p>
          ) : (
            documents.slice(0, 12).map((d) => (
              <Link
                key={d.document_id}
                href={`/documents/${d.document_id}`}
                onClick={close}
                className="flex items-center gap-sm px-4 py-2 rounded-lg text-slate-700 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-white/5"
                title={`${displayFileName(d.file_name)}: fields and pages`}
              >
                <span className="material-symbols-outlined text-sm shrink-0" aria-hidden="true">description</span>
                <span className="font-body-sm text-body-sm truncate">{displayFileName(d.file_name)}</span>
                {d.status !== "indexed" && (
                  <span className="ml-auto text-xs text-slate-600 dark:text-slate-400 shrink-0">{d.status}</span>
                )}
              </Link>
            ))
          )}
        </div>

        <div className="pt-lg pb-md">
          <FileDropzone onUpload={onUpload} uploadState={uploadState} />
        </div>
      </nav>

      {/* Account */}
      <div className="px-md mt-auto pt-md pb-md md:pb-0 border-t border-slate-200 dark:border-slate-800 relative" ref={menuRef}>
        {isAccountMenuOpen && (
          <div
            role="menu"
            aria-label="Account"
            className="absolute bottom-full left-3 right-3 mb-2 bg-white dark:bg-[#0c1021] border border-slate-200 dark:border-slate-800 rounded-2xl p-3 shadow-2xl z-50 fade-in space-y-1"
          >
            {user && (
              <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800 mb-1">
                <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">{user.email}</p>
                <p className="text-xs text-slate-600 dark:text-slate-400">Signed in</p>
              </div>
            )}
            <button
              type="button"
              role="menuitem"
              onClick={() => { setActiveModal("info"); setIsAccountMenuOpen(false); }}
              className="w-full flex items-center gap-2 px-3 py-2 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60 rounded-xl transition-colors text-left cursor-pointer"
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[18px]">info</span>
              <span>Account Info</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => { setActiveModal("support"); setIsAccountMenuOpen(false); }}
              className="w-full flex items-center gap-2 px-3 py-2 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60 rounded-xl transition-colors text-left cursor-pointer"
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[18px]">help</span>
              <span>Help</span>
            </button>
            <div className="border-t border-slate-100 dark:border-slate-800 pt-1 mt-1">
              <button
                type="button"
                role="menuitem"
                onClick={logout}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-xl transition-colors text-left cursor-pointer"
              >
                <span aria-hidden="true" className="material-symbols-outlined text-[18px]">logout</span>
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        )}

        {user && (
          <button
            type="button"
            onClick={() => setIsAccountMenuOpen((prev) => !prev)}
            aria-haspopup="menu"
            aria-expanded={isAccountMenuOpen}
            className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl transition-all border cursor-pointer ${
              isAccountMenuOpen
                ? "bg-slate-200/80 dark:bg-white/10 border-primary/40 shadow-sm"
                : "bg-slate-100/70 dark:bg-white/5 border-slate-200 dark:border-slate-800 hover:bg-slate-200/50 dark:hover:bg-white/10"
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <span aria-hidden="true" className="w-8 h-8 rounded-full bg-primary text-on-primary font-bold text-xs flex items-center justify-center shrink-0">
                {user.email.charAt(0).toUpperCase()}
              </span>
              <span className="min-w-0 text-left">
                <span className="block text-xs font-semibold text-slate-900 dark:text-white truncate max-w-[150px]" title={user.email}>
                  {user.email}
                </span>
                <span className="block text-xs text-slate-600 dark:text-slate-400">Manage account</span>
              </span>
            </span>
            <span aria-hidden="true" className={`material-symbols-outlined text-slate-600 dark:text-slate-400 transition-transform ${isAccountMenuOpen ? "rotate-180" : ""}`}>
              expand_less
            </span>
          </button>
        )}
      </div>
    </>
  );

  const brand = (
    <Link href="/" className="px-lg mb-xl flex items-center gap-sm hover:opacity-80 transition-opacity group" title="Return to Home Page">
      <Image src="/logo.jpg" alt="" width={36} height={36} className="w-9 h-9 rounded-lg object-cover shadow-sm" />
      <span>
        <span className="block font-headline-md text-xl font-bold text-slate-900 dark:text-white group-hover:text-primary transition-colors">
          DocMind
        </span>
        <span className="block font-body-sm text-xs text-slate-600 dark:text-slate-400">Document intelligence</span>
      </span>
    </Link>
  );

  return (
    <>
      <aside className="fixed left-0 top-0 h-screen hidden md:flex flex-col py-lg w-[280px] bg-slate-50 dark:bg-[#0c1021] border-r border-slate-200 dark:border-slate-800 z-40 text-slate-900 dark:text-white transition-colors">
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
        className="flex flex-col py-md bg-slate-50 dark:bg-[#0c1021] text-slate-900 dark:text-white md:hidden"
      >
        <div className="flex items-center justify-between pr-md">
          {brand}
          <button
            type="button"
            onClick={close}
            aria-label="Close the menu"
            className="mb-xl w-10 h-10 rounded-full hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center"
          >
            <span aria-hidden="true" className="material-symbols-outlined">close</span>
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
          <div className="space-y-3 text-sm text-slate-700 dark:text-slate-300">
            <div>
              <p className="text-xs uppercase text-slate-600 dark:text-slate-400 font-semibold">Email</p>
              <p className="font-medium text-slate-900 dark:text-white">{user?.email}</p>
            </div>
            <div>
              <p className="text-xs uppercase text-slate-600 dark:text-slate-400 font-semibold">Account ID</p>
              <p className="font-mono text-xs text-slate-600 dark:text-slate-400">{user?.id}</p>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Your documents, chats and fields are visible to this account only. Spending this month is on the{" "}
              <Link href="/usage" className="text-primary hover:underline">Usage</Link> page.
            </p>
          </div>
        )}
        {activeModal === "support" && (
          <div className="space-y-2 text-sm">
            <a
              href="https://github.com/Heban-7/DocMind#readme"
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-900/50 hover:bg-slate-100 dark:hover:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-800"
            >
              <span className="font-medium text-slate-900 dark:text-white">How DocMind works (README)</span>
              <span className="material-symbols-outlined text-sm" aria-hidden="true">open_in_new</span>
            </a>
            <a
              href="https://github.com/Heban-7/DocMind/issues/new"
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-900/50 hover:bg-slate-100 dark:hover:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-800"
            >
              <span className="font-medium text-slate-900 dark:text-white">Report a problem on GitHub</span>
              <span className="material-symbols-outlined text-sm" aria-hidden="true">bug_report</span>
            </a>
          </div>
        )}
        <div className="pt-2 flex justify-end">
          <button
            type="button"
            onClick={() => setActiveModal(null)}
            className="bg-primary text-on-primary text-xs font-bold px-4 py-2 rounded-xl hover:opacity-90"
          >
            Close
          </button>
        </div>
      </Modal>
    </>
  );
}
